import {
  prisma,
  AllocationMode,
  BatchStatus,
  PaymentInstallmentStatus,
  PaymentStructure,
  PaymentTrigger,
  PricingMode,
  SaleExecutionStatus,
  SaleSettlementStatus,
  SalesOrderStatus,
  Prisma,
} from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { logBatchActivity } from "../../../lib/batch-activity-logger.js";
import type { z } from "zod";
import type {
  createCustomerSchema,
  updateCustomerSchema,
  createSalesOrderSchema,
  updateSalesOrderSchema,
  dispatchSchema,
  settlementSchema,
  recordPaymentSchema,
} from "../schemas/sales.schema.js";
import { allocateHeads, sumAllocationHeads } from "./sales-allocation.service.js";
import { buildCostReference, createBatchCostSnapshot } from "./sales-cost.service.js";

type DbTx = Prisma.TransactionClient;

const orderInclude = {
  customer: { select: { id: true, name: true, customerType: true } },
  destinationCustomer: { select: { id: true, name: true, customerType: true } },
  environment: { select: { id: true, code: true, name: true, type: true } },
  lines: {
    include: { batch: { select: { id: true, code: true, currentQuantity: true } } },
  },
  executions: { select: { id: true, status: true, executedAt: true, farmHeadCount: true } },
} as const;

const executionInclude = {
  salesOrder: { select: { id: true, plannedHeadCount: true, paymentTrigger: true, paymentStructure: true, installmentCount: true } },
  customer: { select: { id: true, name: true } },
  weighRecords: { orderBy: { sequenceNumber: "asc" as const } },
  gmaGuide: true,
  lines: { include: { batch: { select: { id: true, code: true } }, costSnapshot: true } },
  settlement: true,
  installments: { orderBy: { installmentNumber: "asc" as const } },
  paymentRecords: { orderBy: { paidAt: "desc" as const } },
} as const;

async function releasePenIfNoActiveBatch(tx: DbTx, penId: string) {
  const active = await tx.animalBatch.count({ where: { penId, status: BatchStatus.ACTIVE } });
  if (active === 0) {
    await tx.pen.update({ where: { id: penId }, data: { status: "empty" } });
  }
}

async function sellBatchHeads(
  tx: DbTx,
  farmId: string,
  batchId: string,
  headCount: number,
  userId?: string,
) {
  const batch = await tx.animalBatch.findFirst({ where: { id: batchId, farmId } });
  if (!batch || batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, "Batch is not active", "BATCH_NOT_ACTIVE");
  }
  if (headCount > batch.currentQuantity) {
    throw new AppError(400, "Head count exceeds batch quantity", "INSUFFICIENT_BATCH_HEADS");
  }

  const oldPenId = batch.penId;

  if (headCount === batch.currentQuantity) {
    await tx.animalBatch.update({
      where: { id: batchId },
      data: { status: BatchStatus.SOLD, penId: null },
    });
    if (oldPenId) await releasePenIfNoActiveBatch(tx, oldPenId);
    await logBatchActivity(tx, {
      farmId,
      batchId,
      action: "SOLD",
      userId,
      details: { headCount, fullBatch: true },
    });
  } else {
    await tx.animalBatch.update({
      where: { id: batchId },
      data: { currentQuantity: batch.currentQuantity - headCount },
    });
    await logBatchActivity(tx, {
      farmId,
      batchId,
      action: "SOLD",
      userId,
      details: { headCount, remaining: batch.currentQuantity - headCount, partial: true },
    });
  }
}

function calcEstimatedAmount(
  pricingMode: PricingMode,
  pricePerKgBob: number | null | undefined,
  pricePerHeadBob: number | null | undefined,
  netWeightKg: number,
  headCount: number,
): number {
  switch (pricingMode) {
    case PricingMode.LIVE_WEIGHT:
    case PricingMode.CARCASS_WEIGHT:
      return (pricePerKgBob ?? 0) * netWeightKg;
    case PricingMode.PER_HEAD:
      return (pricePerHeadBob ?? 0) * headCount;
    default:
      return 0;
  }
}

function validatePricing(data: {
  pricingMode: PricingMode;
  pricePerKgBob?: number | null;
  pricePerHeadBob?: number | null;
  plannedTotalAmountBob?: number | null;
}) {
  if (data.pricingMode === PricingMode.LIVE_WEIGHT || data.pricingMode === PricingMode.CARCASS_WEIGHT) {
    if (!data.pricePerKgBob) throw new AppError(400, "pricePerKgBob is required for weight-based pricing", "MISSING_PRICE");
  }
  if (data.pricingMode === PricingMode.PER_HEAD && !data.pricePerHeadBob) {
    throw new AppError(400, "pricePerHeadBob is required for per-head pricing", "MISSING_PRICE");
  }
  if (data.pricingMode === PricingMode.FIXED_TOTAL && !data.plannedTotalAmountBob) {
    throw new AppError(400, "plannedTotalAmountBob is required for fixed total pricing", "MISSING_PRICE");
  }
}

// ── Customers ────────────────────────────────────────────────────────────────

export async function listCustomers(farmId: string, activeOnly = true) {
  return prisma.customer.findMany({
    where: { farmId, ...(activeOnly ? { isActive: true } : {}) },
    orderBy: { name: "asc" },
  });
}

export async function getCustomer(farmId: string, id: string) {
  return prisma.customer.findFirst({ where: { id, farmId } });
}

export async function createCustomer(farmId: string, data: z.infer<typeof createCustomerSchema>) {
  const { email, ...rest } = data;
  return prisma.customer.create({
    data: { farmId, ...rest, email: email || null },
  });
}

export async function updateCustomer(farmId: string, id: string, data: z.infer<typeof updateCustomerSchema>) {
  const existing = await prisma.customer.findFirst({ where: { id, farmId } });
  if (!existing) return null;
  const { email, ...rest } = data;
  return prisma.customer.update({
    where: { id },
    data: { ...rest, ...(email !== undefined ? { email: email || null } : {}) },
  });
}

export async function deleteCustomer(farmId: string, id: string) {
  const existing = await prisma.customer.findFirst({ where: { id, farmId } });
  if (!existing) return false;
  await prisma.customer.update({ where: { id }, data: { isActive: false } });
  return true;
}

// ── Sales orders ─────────────────────────────────────────────────────────────

export async function listSalesOrders(farmId: string, status?: SalesOrderStatus) {
  return prisma.salesOrder.findMany({
    where: { farmId, ...(status ? { status } : {}) },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function getSalesOrder(farmId: string, id: string) {
  return prisma.salesOrder.findFirst({ where: { id, farmId }, include: orderInclude });
}

export async function createSalesOrder(farmId: string, data: z.infer<typeof createSalesOrderSchema>) {
  validatePricing(data);
  await assertCustomer(farmId, data.customerId);
  if (data.destinationCustomerId) await assertCustomer(farmId, data.destinationCustomerId);
  await assertEnvironment(farmId, data.environmentId);

  const { plannedDate, manualLines, ...rest } = data;
  return prisma.salesOrder.create({
    data: {
      farmId,
      ...rest,
      plannedDate: plannedDate ? new Date(plannedDate) : null,
      status: SalesOrderStatus.DRAFT,
    },
    include: orderInclude,
  });
}

export async function updateSalesOrder(farmId: string, id: string, data: z.infer<typeof updateSalesOrderSchema>) {
  const order = await prisma.salesOrder.findFirst({ where: { id, farmId } });
  if (!order) return null;
  if (order.status !== SalesOrderStatus.DRAFT) {
    throw new AppError(409, "Only draft orders can be edited", "ORDER_NOT_DRAFT");
  }
  validatePricing({ ...order, ...data });
  const { plannedDate, manualLines, ...rest } = data;
  return prisma.salesOrder.update({
    where: { id },
    data: {
      ...rest,
      ...(plannedDate !== undefined ? { plannedDate: plannedDate ? new Date(plannedDate) : null } : {}),
    },
    include: orderInclude,
  });
}

export async function getCostReference(
  farmId: string,
  params: {
    environmentId: string;
    plannedHeadCount: number;
    allocationMode: AllocationMode;
    weightTier?: import("@greeet/database").BatchWeightTier;
    minAvgWeightKg?: number;
    pricePerKgBob?: number;
    plannedAvgWeightKg?: number;
    manualLines?: { batchId: string; plannedHeadCount: number }[];
  },
) {
  const lines = await allocateHeads(farmId, params.environmentId, params.plannedHeadCount, {
    weightTier: params.weightTier,
    minAvgWeightKg: params.minAvgWeightKg,
    manualLines: params.manualLines,
    allowPartial: true,
  });
  const allocated = lines.reduce((s, l) => s + l.plannedHeadCount, 0);
  const ref = await buildCostReference(farmId, lines, params.pricePerKgBob, params.plannedAvgWeightKg);
  const shortfall = params.plannedHeadCount - allocated;
  return {
    ...ref,
    allocationWarning:
      shortfall > 0
        ? {
            requestedHeadCount: params.plannedHeadCount,
            availableHeadCount: allocated,
            shortfallHeadCount: shortfall,
          }
        : null,
  };
}

export async function confirmSalesOrder(farmId: string, id: string) {
  const order = await prisma.salesOrder.findFirst({ where: { id, farmId } });
  if (!order) return null;
  if (order.status !== SalesOrderStatus.DRAFT) {
    throw new AppError(409, "Order is not in draft status", "ORDER_NOT_DRAFT");
  }

  if (order.allocationMode === AllocationMode.ASSIGN_AT_EXECUTE) {
    return prisma.salesOrder.update({
      where: { id },
      data: { status: SalesOrderStatus.CONFIRMED },
      include: orderInclude,
    });
  }

  const allocation = await allocateHeads(farmId, order.environmentId, order.plannedHeadCount, {
    weightTier: order.weightTier ?? undefined,
    minAvgWeightKg: order.minAvgWeightKg ?? undefined,
  });

  return prisma.$transaction(async (tx) => {
    await tx.salesOrderLine.deleteMany({ where: { salesOrderId: id } });
    await tx.salesOrderLine.createMany({
      data: allocation.map((l) => ({
        salesOrderId: id,
        batchId: l.batchId,
        plannedHeadCount: l.plannedHeadCount,
        pricePerKgBob: order.pricePerKgBob,
      })),
    });
    return tx.salesOrder.update({
      where: { id },
      data: { status: SalesOrderStatus.CONFIRMED },
      include: orderInclude,
    });
  });
}

export async function cancelSalesOrder(farmId: string, id: string) {
  const order = await prisma.salesOrder.findFirst({ where: { id, farmId } });
  if (!order) return null;
  if (order.status === SalesOrderStatus.SETTLED || order.status === SalesOrderStatus.CANCELLED) {
    throw new AppError(409, "Cannot cancel this order", "ORDER_NOT_CANCELLABLE");
  }
  return prisma.salesOrder.update({
    where: { id },
    data: { status: SalesOrderStatus.CANCELLED },
    include: orderInclude,
  });
}

// ── Dispatch ─────────────────────────────────────────────────────────────────

export async function dispatchSalesOrder(
  farmId: string,
  orderId: string,
  data: z.infer<typeof dispatchSchema>,
  userId?: string,
) {
  const order = await prisma.salesOrder.findFirst({
    where: { id: orderId, farmId },
    include: { lines: true },
  });
  if (!order) return null;
  if (order.status !== SalesOrderStatus.CONFIRMED && order.status !== SalesOrderStatus.PARTIALLY_DISPATCHED) {
    throw new AppError(409, "Order must be confirmed to dispatch", "ORDER_NOT_CONFIRMED");
  }

  const avgWeight = data.avgWeightKg;
  const totalWeight = avgWeight * data.headCount;
  const netWeight = totalWeight * (1 - data.shrinkPct / 100);

  let lineAllocations: { batchId: string; headCount: number }[];

  if (order.allocationMode === AllocationMode.ASSIGN_AT_EXECUTE || order.lines.length === 0) {
    if (!data.lineHeadCounts?.length) {
      const alloc = await allocateHeads(farmId, order.environmentId, data.headCount, {
        weightTier: order.weightTier ?? undefined,
        minAvgWeightKg: order.minAvgWeightKg ?? undefined,
      });
      lineAllocations = alloc.map((l) => ({ batchId: l.batchId, headCount: l.plannedHeadCount }));
    } else {
      lineAllocations = data.lineHeadCounts;
    }
  } else if (data.lineHeadCounts?.length) {
    lineAllocations = data.lineHeadCounts;
  } else {
    lineAllocations = order.lines.map((l) => ({ batchId: l.batchId, headCount: l.plannedHeadCount }));
  }

  const totalHeads = lineAllocations.reduce((s, l) => s + l.headCount, 0);
  if (totalHeads !== data.headCount) {
    throw new AppError(400, `Line head counts (${totalHeads}) must match dispatch head count (${data.headCount})`, "HEAD_COUNT_MISMATCH");
  }

  const estimatedAmount = order.pricingMode === PricingMode.FIXED_TOTAL
    ? (order.plannedTotalAmountBob ?? 0)
    : calcEstimatedAmount(order.pricingMode, order.pricePerKgBob, order.pricePerHeadBob, netWeight, data.headCount);

  const executedAt = new Date(data.executedAt);
  const gma = data.gmaGuide;

  return prisma.$transaction(async (tx) => {
    const execution = await tx.saleExecution.create({
      data: {
        farmId,
        salesOrderId: orderId,
        customerId: order.customerId,
        executedAt,
        pricingMode: order.pricingMode,
        pricePerKgBob: order.pricePerKgBob,
        pricePerHeadBob: order.pricePerHeadBob,
        farmHeadCount: data.headCount,
        farmTotalWeightKg: totalWeight,
        farmAvgWeightKg: avgWeight,
        shrinkPct: data.shrinkPct,
        farmNetWeightKg: netWeight,
        estimatedAmountBob: estimatedAmount,
        transferFormRef: data.transferFormRef ?? null,
        notes: data.notes ?? null,
        gmaGuide: {
          create: {
            guideNumber: gma.guideNumber,
            internalGuideNumber: gma.internalGuideNumber ?? null,
            issuedAt: new Date(gma.issuedAt),
            validUntilAt: new Date(gma.validUntilAt),
            applicantName: gma.applicantName,
            applicantCi: gma.applicantCi,
            originFarmName: gma.originFarmName,
            originSenasagCode: gma.originSenasagCode ?? null,
            originLocation: gma.originLocation ?? null,
            originOwnerName: gma.originOwnerName ?? null,
            destinationName: gma.destinationName,
            destinationSenasagCode: gma.destinationSenasagCode ?? null,
            destinationLocation: gma.destinationLocation ?? null,
            destinationOwnerName: gma.destinationOwnerName ?? null,
            vehiclePlate: gma.vehiclePlate,
            rtaNumber: gma.rtaNumber ?? null,
            driverName: gma.driverName ?? null,
            driverCi: gma.driverCi ?? null,
            countUnder6Male: gma.countUnder6Male,
            countUnder6Female: gma.countUnder6Female,
            count7to24: gma.count7to24,
            countOver24: gma.countOver24,
            totalSwine: gma.totalSwine,
            issuedByName: gma.issuedByName ?? null,
            localOfficeName: gma.localOfficeName ?? null,
            localOfficeCode: gma.localOfficeCode ?? null,
            notes: gma.notes ?? null,
          },
        },
      },
    });

    const weightPerHead = totalWeight / data.headCount;
    for (const line of lineAllocations) {
      const lineNetWeight = weightPerHead * line.headCount * (1 - data.shrinkPct / 100);
      const lineAmount = order.pricingMode === PricingMode.FIXED_TOTAL
        ? (estimatedAmount * line.headCount) / data.headCount
        : calcEstimatedAmount(order.pricingMode, order.pricePerKgBob, order.pricePerHeadBob, lineNetWeight, line.headCount);

      const execLine = await tx.saleExecutionLine.create({
        data: {
          saleExecutionId: execution.id,
          batchId: line.batchId,
          headCount: line.headCount,
          grossWeightKg: weightPerHead * line.headCount,
          netWeightKg: lineNetWeight,
          amountBob: lineAmount,
        },
      });

      await sellBatchHeads(tx, farmId, line.batchId, line.headCount, userId);
      await createBatchCostSnapshot(farmId, line.batchId, line.headCount, execLine.id, lineAmount, tx);
    }

    const dispatchedTotal = await tx.saleExecution.aggregate({
      where: { salesOrderId: orderId },
      _sum: { farmHeadCount: true },
    });
    const dispatchedHeads = dispatchedTotal._sum.farmHeadCount ?? 0;
    let newStatus: SalesOrderStatus = SalesOrderStatus.PARTIALLY_DISPATCHED;
    if (dispatchedHeads >= order.plannedHeadCount) {
      newStatus = SalesOrderStatus.DISPATCHED;
    }
    await tx.salesOrder.update({ where: { id: orderId }, data: { status: newStatus } });

    if (order.paymentTrigger === PaymentTrigger.ON_DISPATCH && order.paymentStructure === PaymentStructure.SINGLE) {
      await tx.salePaymentInstallment.create({
        data: {
          saleExecutionId: execution.id,
          installmentNumber: 1,
          dueDate: executedAt,
          amountBob: estimatedAmount,
          status: PaymentInstallmentStatus.PENDING,
        },
      });
    }

    return tx.saleExecution.findUnique({
      where: { id: execution.id },
      include: executionInclude,
    });
  });
}

// ── Settlement ───────────────────────────────────────────────────────────────

export async function createSettlement(
  farmId: string,
  executionId: string,
  data: z.infer<typeof settlementSchema>,
) {
  const execution = await prisma.saleExecution.findFirst({
    where: { id: executionId, farmId },
    include: { salesOrder: true, settlement: true },
  });
  if (!execution) return null;
  if (execution.settlement) {
    throw new AppError(409, "Settlement already exists", "SETTLEMENT_EXISTS");
  }

  const netWeight = data.slaughterhouseGrossWeightKg * (1 - data.shrinkPct / 100);
  const pricePerKg = data.officialPricePerKgBob ?? execution.pricePerKgBob ?? execution.salesOrder.pricePerKgBob ?? 0;
  const order = execution.salesOrder;

  let finalAmount: number;
  if (order.pricingMode === PricingMode.FIXED_TOTAL) {
    finalAmount = order.plannedTotalAmountBob ?? execution.estimatedAmountBob;
  } else if (order.pricingMode === PricingMode.PER_HEAD) {
    finalAmount = (execution.pricePerHeadBob ?? order.pricePerHeadBob ?? 0) * execution.farmHeadCount;
  } else {
    finalAmount = pricePerKg * netWeight;
  }

  const weightDiff = netWeight - execution.farmNetWeightKg;

  return prisma.saleSettlement.create({
    data: {
      saleExecutionId: executionId,
      status: SaleSettlementStatus.PENDING,
      settledAt: new Date(data.settledAt),
      slaughterhouseGrossWeightKg: data.slaughterhouseGrossWeightKg,
      shrinkPct: data.shrinkPct,
      slaughterhouseNetWeightKg: netWeight,
      officialPricePerKgBob: pricePerKg,
      finalAmountBob: finalAmount,
      weightDifferenceKg: weightDiff,
      settlementNotes: data.settlementNotes ?? null,
      verifiedBy: data.verifiedBy ?? null,
    },
  });
}

export async function confirmSettlement(
  farmId: string,
  executionId: string,
  installmentDueDates?: string[],
) {
  const execution = await prisma.saleExecution.findFirst({
    where: { id: executionId, farmId },
    include: { salesOrder: true, settlement: true, installments: true },
  });
  if (!execution?.settlement) return null;
  if (execution.settlement.status === SaleSettlementStatus.CONFIRMED) {
    throw new AppError(409, "Settlement already confirmed", "SETTLEMENT_CONFIRMED");
  }

  const order = execution.salesOrder;
  const finalAmount = execution.settlement.finalAmountBob;
  const settledAt = execution.settlement.settledAt;

  return prisma.$transaction(async (tx) => {
    await tx.saleSettlement.update({
      where: { id: execution.settlement!.id },
      data: { status: SaleSettlementStatus.CONFIRMED },
    });
    await tx.saleExecution.update({
      where: { id: executionId },
      data: { status: SaleExecutionStatus.SETTLED },
    });

    const existingInstallments = execution.installments.length;
    if (existingInstallments === 0) {
      if (order.paymentStructure === PaymentStructure.INSTALLMENTS && order.installmentCount) {
        const count = order.installmentCount;
        const amountEach = finalAmount / count;
        for (let i = 0; i < count; i++) {
          const dueDate = installmentDueDates?.[i]
            ? new Date(installmentDueDates[i])
            : new Date(settledAt.getTime() + (i + 1) * 30 * 24 * 60 * 60 * 1000);
          await tx.salePaymentInstallment.create({
            data: {
              saleExecutionId: executionId,
              installmentNumber: i + 1,
              dueDate,
              amountBob: amountEach,
              status: PaymentInstallmentStatus.PENDING,
            },
          });
        }
      } else if (
        order.paymentTrigger === PaymentTrigger.ON_SLAUGHTERHOUSE_WEIGHT ||
        order.paymentTrigger === PaymentTrigger.ON_DELIVERY ||
        order.paymentTrigger === PaymentTrigger.CUSTOM
      ) {
        await tx.salePaymentInstallment.create({
          data: {
            saleExecutionId: executionId,
            installmentNumber: 1,
            dueDate: settledAt,
            amountBob: finalAmount,
            status: PaymentInstallmentStatus.PENDING,
          },
        });
      }
    }

    const orderExecutions = await tx.saleExecution.findMany({
      where: { salesOrderId: order.id },
      include: { settlement: true },
    });
    const allSettled = orderExecutions.every(
      (e) => e.status === SaleExecutionStatus.SETTLED ||
        (e.settlement?.status === SaleSettlementStatus.CONFIRMED),
    );
    if (allSettled) {
      await tx.salesOrder.update({
        where: { id: order.id },
        data: { status: SalesOrderStatus.SETTLED },
      });
    }

    return tx.saleExecution.findUnique({
      where: { id: executionId },
      include: executionInclude,
    });
  });
}

// ── Payments ─────────────────────────────────────────────────────────────────

export async function recordPayment(
  farmId: string,
  executionId: string,
  data: z.infer<typeof recordPaymentSchema>,
) {
  const execution = await prisma.saleExecution.findFirst({ where: { id: executionId, farmId } });
  if (!execution) return null;

  const paidAt = data.paidAt ? new Date(data.paidAt) : new Date();

  return prisma.$transaction(async (tx) => {
    const record = await tx.salePaymentRecord.create({
      data: {
        saleExecutionId: executionId,
        installmentId: data.installmentId ?? null,
        amountBob: data.amountBob,
        paymentMethod: data.paymentMethod,
        paymentReference: data.paymentReference ?? null,
        paidAt,
        notes: data.notes ?? null,
      },
    });

    if (data.installmentId) {
      const inst = await tx.salePaymentInstallment.findUnique({ where: { id: data.installmentId } });
      if (inst) {
        const newPaid = inst.paidAmountBob + data.amountBob;
        let status: PaymentInstallmentStatus = PaymentInstallmentStatus.PARTIAL;
        if (newPaid >= inst.amountBob) status = PaymentInstallmentStatus.PAID;
        await tx.salePaymentInstallment.update({
          where: { id: data.installmentId },
          data: {
            paidAmountBob: newPaid,
            status,
            paidAt: status === PaymentInstallmentStatus.PAID ? paidAt : inst.paidAt,
            paymentMethod: data.paymentMethod,
            paymentReference: data.paymentReference ?? inst.paymentReference,
          },
        });
      }
    }

    return record;
  });
}

export async function listReceivables(farmId: string) {
  return prisma.salePaymentInstallment.findMany({
    where: {
      saleExecution: { farmId },
      status: { in: [PaymentInstallmentStatus.PENDING, PaymentInstallmentStatus.PARTIAL, PaymentInstallmentStatus.OVERDUE] },
    },
    include: {
      saleExecution: {
        select: {
          id: true,
          executedAt: true,
          customer: { select: { id: true, name: true } },
          salesOrder: { select: { id: true } },
        },
      },
    },
    orderBy: { dueDate: "asc" },
  });
}

export async function listExecutions(farmId: string) {
  return prisma.saleExecution.findMany({
    where: { farmId },
    include: executionInclude,
    orderBy: { executedAt: "desc" },
  });
}

export async function getExecution(farmId: string, id: string) {
  return prisma.saleExecution.findFirst({ where: { id, farmId }, include: executionInclude });
}

export async function getBatchEconomics(farmId: string, batchId: string) {
  const batch = await prisma.animalBatch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) return null;

  const { computeBatchCosts } = await import("./sales-cost.service.js");
  const costs = await computeBatchCosts(farmId, batchId);
  const snapshots = await prisma.batchCostSnapshot.findMany({
    where: { batchId, farmId },
    include: { saleExecutionLine: { include: { saleExecution: { select: { executedAt: true } } } } },
    orderBy: { computedAt: "desc" },
  });

  return { batch: { id: batch.id, code: batch.code, status: batch.status }, costs, sales: snapshots };
}

export async function getBatchMarginReport(
  farmId: string,
  from?: string,
  to?: string,
) {
  const where: Prisma.BatchCostSnapshotWhereInput = { farmId };
  if (from || to) {
    where.computedAt = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(to) } : {}),
    };
  }

  return prisma.batchCostSnapshot.findMany({
    where,
    include: {
      batch: { select: { id: true, code: true } },
      saleExecutionLine: {
        include: {
          saleExecution: {
            select: {
              executedAt: true,
              customer: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
    orderBy: { computedAt: "desc" },
  });
}

export async function getGmaPrefill(farmId: string, orderId: string) {
  const order = await prisma.salesOrder.findFirst({
    where: { id: orderId, farmId },
    include: {
      customer: { select: { name: true } },
      destinationCustomer: true,
    },
  });
  if (!order) return null;

  const farm = await prisma.farm.findUnique({ where: { id: farmId } });
  const dest = order.destinationCustomer;

  const issuedAt = new Date();
  const validUntil = new Date(issuedAt.getTime() + 7 * 24 * 60 * 60 * 1000);

  return {
    originFarmName: farm?.name ?? order.customer.name,
    originLocation: farm?.city ? `${farm.city}, ${farm.country}` : farm?.country ?? null,
    destinationName: dest?.name ?? order.customer.name,
    destinationSenasagCode: dest?.senasagCode ?? null,
    destinationLocation: dest?.city && dest?.department
      ? `${dest.department}/${dest.city}`
      : dest?.city ?? dest?.department ?? null,
    destinationOwnerName: dest?.ownerName ?? dest?.legalName ?? null,
    issuedAt: issuedAt.toISOString(),
    validUntilAt: validUntil.toISOString(),
    totalSwine: order.plannedHeadCount,
  };
}

async function assertCustomer(farmId: string, id: string) {
  const c = await prisma.customer.findFirst({ where: { id, farmId, isActive: true } });
  if (!c) throw new AppError(404, "Customer not found", "CUSTOMER_NOT_FOUND");
}

async function assertEnvironment(farmId: string, id: string) {
  const e = await prisma.environment.findFirst({ where: { id, farmId } });
  if (!e) throw new AppError(404, "Environment not found", "ENVIRONMENT_NOT_FOUND");
}
