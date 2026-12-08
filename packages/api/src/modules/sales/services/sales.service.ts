import { featureOn } from "../../../core/farm-features.js";
import {
  prisma,
  AllocationMode,
  BatchStatus,
  CashDirection,
  CashSource,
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
import { allocateHeads, mergeManualLines, sumAllocationHeads } from "./sales-allocation.service.js";
import { getCustomerCredit } from "../../finance/services/finance-reports.service.js";
import { postCashMovement, resolveCashAccountId } from "../../finance/services/cash.service.js";
import { assertPeriodOpen } from "../../finance/services/accounting.service.js";
import { buildCostReference, createBatchCostSnapshot } from "./sales-cost.service.js";

const round2 = (n: number) => Number(n.toFixed(2));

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

export const executionInclude = {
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

export async function sellBatchHeads(
  tx: DbTx,
  farmId: string,
  batchId: string,
  headCount: number,
  userId?: string,
) {
  const batch = await tx.animalBatch.findFirst({ where: { id: batchId, farmId } });
  if (!batch || batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, `El lote ${batch?.code ?? ""} no está activo`, "BATCH_NOT_ACTIVE");
  }
  // Descuento atómico: si otra operación ya tomó esas cabezas, no se vende de más.
  const res = await tx.animalBatch.updateMany({
    where: { id: batchId, farmId, status: BatchStatus.ACTIVE, currentQuantity: { gte: headCount } },
    data: { currentQuantity: { decrement: headCount } },
  });
  if (res.count === 0) {
    throw new AppError(409, `El lote ${batch.code} no tiene ${headCount} cabezas disponibles`, "INSUFFICIENT_BATCH_HEADS");
  }
  const after = await tx.animalBatch.findUniqueOrThrow({ where: { id: batchId }, select: { currentQuantity: true, penId: true } });

  if (after.currentQuantity === 0) {
    await tx.animalBatch.update({
      where: { id: batchId },
      data: { status: BatchStatus.SOLD, penId: null, closedAt: new Date() },
    });
    if (after.penId) await releasePenIfNoActiveBatch(tx, after.penId);
    await logBatchActivity(tx, {
      farmId,
      batchId,
      action: "SOLD",
      userId,
      details: { headCount, fullBatch: true },
    });
  } else {
    await logBatchActivity(tx, {
      farmId,
      batchId,
      action: "SOLD",
      userId,
      details: { headCount, remaining: after.currentQuantity, partial: true },
    });
  }
}

/** Cabezas ya despachadas de cada lote en las ejecuciones del pedido. */
async function dispatchedByBatch(db: DbTx | typeof prisma, orderId: string): Promise<Map<string, number>> {
  const rows = await db.saleExecutionLine.groupBy({
    by: ["batchId"],
    where: { saleExecution: { salesOrderId: orderId } },
    _sum: { headCount: true },
  });
  return new Map(rows.map((r) => [r.batchId, r._sum.headCount ?? 0]));
}

/** Une líneas repetidas del mismo lote y descarta las de 0 cabezas. */
/** Monto que puede llegar como number o Prisma.Decimal (columnas numeric). */
type Num = number | Prisma.Decimal;

function mergeAllocations(lines: { batchId: string; headCount: number }[]) {
  const m = new Map<string, number>();
  for (const l of lines) if (l.headCount > 0) m.set(l.batchId, (m.get(l.batchId) ?? 0) + l.headCount);
  return [...m].map(([batchId, headCount]) => ({ batchId, headCount }));
}

function calcEstimatedAmount(
  pricingMode: PricingMode,
  pricePerKgBob: Num | null | undefined,
  pricePerHeadBob: Num | null | undefined,
  netWeightKg: number,
  headCount: number,
): number {
  switch (pricingMode) {
    case PricingMode.LIVE_WEIGHT:
    case PricingMode.CARCASS_WEIGHT:
      return Number(pricePerKgBob ?? 0) * netWeightKg;
    case PricingMode.PER_HEAD:
      return Number(pricePerHeadBob ?? 0) * headCount;
    default:
      return 0;
  }
}

function validatePricing(data: {
  pricingMode: PricingMode;
  pricePerKgBob?: Num | null;
  pricePerHeadBob?: Num | null;
  plannedTotalAmountBob?: Num | null;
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

  const { plannedDate, manualLines: rawLines, ...rest } = data;
  const manualLines = rawLines ? mergeManualLines(rawLines) : rawLines;
  const isManual = rest.allocationMode === AllocationMode.MANUAL_BATCHES;
  if (isManual) {
    assertManualLinesMatch(manualLines, rest.plannedHeadCount);
    await allocateHeads(farmId, rest.environmentId, rest.plannedHeadCount, { manualLines });
  }
  return prisma.salesOrder.create({
    data: {
      farmId,
      ...rest,
      plannedDate: plannedDate ? new Date(plannedDate) : null,
      status: SalesOrderStatus.DRAFT,
      ...(isManual && manualLines
        ? {
            lines: {
              create: manualLines.map((l) => ({
                batchId: l.batchId,
                plannedHeadCount: l.plannedHeadCount,
                pricePerKgBob: rest.pricePerKgBob ?? null,
              })),
            },
          }
        : {}),
    },
    include: orderInclude,
  });
}

function assertManualLinesMatch(
  manualLines: { batchId: string; plannedHeadCount: number }[] | undefined,
  plannedHeadCount: number,
) {
  if (!manualLines?.length) {
    throw new AppError(400, "manualLines is required for manual batch allocation", "MANUAL_LINES_REQUIRED");
  }
  const total = manualLines.reduce((s, l) => s + l.plannedHeadCount, 0);
  if (total !== plannedHeadCount) {
    throw new AppError(
      400,
      `Manual lines (${total}) must match planned head count (${plannedHeadCount})`,
      "HEAD_COUNT_MISMATCH",
    );
  }
}

export async function updateSalesOrder(farmId: string, id: string, data: z.infer<typeof updateSalesOrderSchema>) {
  const order = await prisma.salesOrder.findFirst({ where: { id, farmId } });
  if (!order) return null;
  if (order.status !== SalesOrderStatus.DRAFT) {
    throw new AppError(409, "Only draft orders can be edited", "ORDER_NOT_DRAFT");
  }
  validatePricing({ ...order, ...data });
  const { plannedDate, manualLines: rawLines, ...rest } = data;
  const manualLines = rawLines ? mergeManualLines(rawLines) : rawLines;
  if (rest.customerId) await assertCustomer(farmId, rest.customerId);
  if (rest.destinationCustomerId) await assertCustomer(farmId, rest.destinationCustomerId);
  if (rest.environmentId) await assertEnvironment(farmId, rest.environmentId);
  const mode = rest.allocationMode ?? order.allocationMode;
  const headCount = rest.plannedHeadCount ?? order.plannedHeadCount;
  const envId = rest.environmentId ?? order.environmentId;
  const replaceLines = mode === AllocationMode.MANUAL_BATCHES && manualLines !== undefined;
  // Si cambia ambiente, cabezas o modo en asignación manual, las líneas viejas ya no sirven.
  const linesStale =
    mode === AllocationMode.MANUAL_BATCHES &&
    (envId !== order.environmentId || headCount !== order.plannedHeadCount || mode !== order.allocationMode);
  if (linesStale && !replaceLines) {
    throw new AppError(400, "Indica de nuevo los lotes: cambiaste ambiente, cabezas o modo de asignación", "MANUAL_LINES_REQUIRED");
  }
  if (replaceLines) {
    assertManualLinesMatch(manualLines, headCount);
    await allocateHeads(farmId, envId, headCount, { manualLines, excludeOrderId: id });
  }
  return prisma.$transaction(async (tx) => {
    if (replaceLines || (mode !== AllocationMode.MANUAL_BATCHES && order.allocationMode === AllocationMode.MANUAL_BATCHES)) {
      await tx.salesOrderLine.deleteMany({ where: { salesOrderId: id } });
    }
    if (replaceLines) {
      await tx.salesOrderLine.createMany({
        data: manualLines!.map((l) => ({
          salesOrderId: id,
          batchId: l.batchId,
          plannedHeadCount: l.plannedHeadCount,
          pricePerKgBob: rest.pricePerKgBob ?? order.pricePerKgBob,
        })),
      });
    }
    return tx.salesOrder.update({
      where: { id },
      data: {
        ...rest,
        ...(plannedDate !== undefined ? { plannedDate: plannedDate ? new Date(plannedDate) : null } : {}),
      },
      include: orderInclude,
    });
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
    throw new AppError(409, "El pedido no está en borrador", "ORDER_NOT_DRAFT");
  }
  await assertCreditAvailable(farmId, order);

  if (order.allocationMode === AllocationMode.ASSIGN_AT_EXECUTE) {
    return prisma.salesOrder.update({
      where: { id },
      data: { status: SalesOrderStatus.CONFIRMED },
      include: orderInclude,
    });
  }

  let manualLines: { batchId: string; plannedHeadCount: number }[] | undefined;
  if (order.allocationMode === AllocationMode.MANUAL_BATCHES) {
    const existing = await prisma.salesOrderLine.findMany({ where: { salesOrderId: id } });
    manualLines = existing.map((l) => ({ batchId: l.batchId, plannedHeadCount: l.plannedHeadCount }));
    assertManualLinesMatch(manualLines, order.plannedHeadCount);
  }
  const allocation = await allocateHeads(farmId, order.environmentId, order.plannedHeadCount, {
    weightTier: order.weightTier ?? undefined,
    minAvgWeightKg: order.minAvgWeightKg ?? undefined,
    manualLines,
    excludeOrderId: id,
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

/** Monto esperado del pedido según su forma de precio (para el control de crédito). */
function expectedOrderAmount(order: {
  pricingMode: PricingMode;
  pricePerKgBob: Num | null;
  pricePerHeadBob: Num | null;
  plannedTotalAmountBob: Num | null;
  plannedHeadCount: number;
  plannedAvgWeightKg: number | null;
}) {
  if (order.pricingMode === PricingMode.FIXED_TOTAL) return Number(order.plannedTotalAmountBob ?? 0);
  return calcEstimatedAmount(
    order.pricingMode,
    order.pricePerKgBob,
    order.pricePerHeadBob,
    (order.plannedAvgWeightKg ?? 0) * order.plannedHeadCount,
    order.plannedHeadCount,
  );
}

/** Clientes a crédito con límite: el saldo pendiente más este pedido no puede superarlo. */
async function assertCreditAvailable(
  farmId: string,
  order: Parameters<typeof expectedOrderAmount>[0] & { customerId: string },
) {
  const credit = await getCustomerCredit(farmId, order.customerId);
  if (credit.paymentTerms !== "CREDIT" || credit.creditLimitBob <= 0) return;
  const amount = round2(expectedOrderAmount(order));
  if (credit.outstandingBob + amount > credit.creditLimitBob + 0.01) {
    throw new AppError(
      409,
      `El cliente supera su límite de crédito (pendiente Bs ${credit.outstandingBob}, pedido Bs ${amount}, límite Bs ${credit.creditLimitBob})`,
      "CREDIT_LIMIT_EXCEEDED",
    );
  }
}

export async function cancelSalesOrder(farmId: string, id: string) {
  const order = await prisma.salesOrder.findFirst({ where: { id, farmId } });
  if (!order) return null;
  if (order.status === SalesOrderStatus.SETTLED || order.status === SalesOrderStatus.CANCELLED) {
    throw new AppError(409, "Cannot cancel this order", "ORDER_NOT_CANCELLABLE");
  }
  const executions = await prisma.saleExecution.count({ where: { salesOrderId: id } });
  if (executions > 0) {
    throw new AppError(409, "Order already has dispatches and cannot be cancelled", "ORDER_HAS_DISPATCHES");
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
    throw new AppError(409, "El pedido debe estar confirmado para despacharlo", "ORDER_NOT_CONFIRMED");
  }

  const alreadyByBatch = await dispatchedByBatch(prisma, orderId);
  const alreadyDispatched = [...alreadyByBatch.values()].reduce((a, b) => a + b, 0);
  const pendingHeads = order.plannedHeadCount - alreadyDispatched;
  if (data.headCount > pendingHeads) {
    throw new AppError(
      400,
      `El pedido tiene ${pendingHeads} cabezas pendientes; no se pueden despachar ${data.headCount}`,
      "DISPATCH_EXCEEDS_ORDER",
    );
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
        excludeOrderId: order.id,
      });
      lineAllocations = alloc.map((l) => ({ batchId: l.batchId, headCount: l.plannedHeadCount }));
    } else {
      lineAllocations = data.lineHeadCounts;
    }
  } else if (data.lineHeadCounts?.length) {
    lineAllocations = data.lineHeadCounts;
  } else {
    // Sin detalle: lo que falta de cada línea del pedido (no las cantidades originales).
    lineAllocations = order.lines
      .map((l) => ({ batchId: l.batchId, headCount: Math.max(l.plannedHeadCount - (alreadyByBatch.get(l.batchId) ?? 0), 0) }))
      .filter((l) => l.headCount > 0);
  }
  lineAllocations = mergeAllocations(lineAllocations);

  const totalHeads = lineAllocations.reduce((s, l) => s + l.headCount, 0);
  if (totalHeads !== data.headCount) {
    throw new AppError(400, `La suma por lote (${totalHeads}) no coincide con las cabezas despachadas (${data.headCount})`, "HEAD_COUNT_MISMATCH");
  }

  // Los lotes deben ser del pedido (o, si se asignan al despachar, del ambiente del pedido).
  const batches = await prisma.animalBatch.findMany({
    where: { farmId, id: { in: lineAllocations.map((l) => l.batchId) } },
    select: { id: true, code: true, environmentId: true, status: true, withdrawalUntil: true, quarantineUntil: true },
  });
  if (batches.length !== lineAllocations.length) throw new AppError(400, "Algún lote no existe en la granja", "BATCH_NOT_FOUND");
  const executedAt = new Date(data.executedAt);
  const orderLineByBatch = new Map(order.lines.map((l) => [l.batchId, l.plannedHeadCount]));
  const assignAtExecute = order.allocationMode === AllocationMode.ASSIGN_AT_EXECUTE || order.lines.length === 0;
  for (const b of batches) {
    if (assignAtExecute) {
      if (b.environmentId !== order.environmentId) {
        throw new AppError(400, `El lote ${b.code} no está en el ambiente del pedido`, "BATCH_NOT_IN_ORDER");
      }
    } else {
      const planned = orderLineByBatch.get(b.id);
      if (planned === undefined) throw new AppError(400, `El lote ${b.code} no es parte del pedido`, "BATCH_NOT_IN_ORDER");
      const want = lineAllocations.find((l) => l.batchId === b.id)!.headCount;
      const left = planned - (alreadyByBatch.get(b.id) ?? 0);
      if (want > left) throw new AppError(400, `Del lote ${b.code} quedan ${left} cabezas por despachar en este pedido`, "DISPATCH_EXCEEDS_LINE");
    }
    // Inocuidad: no se despacha a faena un lote en período de retiro de un medicamento.
    if (b.quarantineUntil && b.quarantineUntil > executedAt && (await featureOn(farmId, "quarantine"))) {
      throw new AppError(409, `El lote ${b.code} está en cuarentena hasta el ${b.quarantineUntil.toISOString().slice(0, 10)}`, "QUARANTINE_ACTIVE");
    }
    if (b.withdrawalUntil && b.withdrawalUntil > executedAt && (await featureOn(farmId, "withdrawal"))) {
      throw new AppError(
        409,
        `El lote ${b.code} está en período de retiro hasta el ${b.withdrawalUntil.toISOString().slice(0, 10)}`,
        "WITHDRAWAL_ACTIVE",
      );
    }
  }

  const gma = data.gmaGuide;
  if (gma.totalSwine !== data.headCount) {
    throw new AppError(400, `La guía GMA ampara ${gma.totalSwine} cerdos y se despachan ${data.headCount}`, "GMA_HEAD_MISMATCH");
  }
  if (new Date(gma.validUntilAt) < executedAt || new Date(gma.issuedAt).getTime() > executedAt.getTime() + 24 * 3600_000) {
    throw new AppError(400, "La guía GMA no está vigente en la fecha del despacho", "GMA_NOT_VALID");
  }

  // Total fijo: cada despacho parcial lleva la parte proporcional, no el total del pedido.
  const estimatedAmount = order.pricingMode === PricingMode.FIXED_TOTAL
    ? round2((Number(order.plannedTotalAmountBob ?? 0) * data.headCount) / Math.max(order.plannedHeadCount, 1))
    : calcEstimatedAmount(order.pricingMode, order.pricePerKgBob, order.pricePerHeadBob, netWeight, data.headCount);

  return prisma.$transaction(async (tx) => {
    await assertPeriodOpen(tx, farmId, executedAt);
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

      // Primero el costo (con las cabezas previas a la venta), luego se descuentan.
      await createBatchCostSnapshot(farmId, line.batchId, line.headCount, execLine.id, lineAmount, tx);
      await sellBatchHeads(tx, farmId, line.batchId, line.headCount, userId);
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
    throw new AppError(409, "La venta ya tiene liquidación", "SETTLEMENT_EXISTS");
  }
  await assertPeriodOpen(prisma, farmId, execution.executedAt);

  const netWeight = data.slaughterhouseGrossWeightKg * (1 - data.shrinkPct / 100);
  const pricePerKg = data.officialPricePerKgBob ?? execution.pricePerKgBob ?? execution.salesOrder.pricePerKgBob ?? 0;
  const order = execution.salesOrder;

  let finalAmount: number;
  if (order.pricingMode === PricingMode.FIXED_TOTAL) {
    // Proporcional a las cabezas de este despacho (un pedido puede despacharse en partes).
    finalAmount = order.plannedTotalAmountBob != null
      ? round2((Number(order.plannedTotalAmountBob) * execution.farmHeadCount) / Math.max(order.plannedHeadCount, 1))
      : Number(execution.estimatedAmountBob);
  } else if (order.pricingMode === PricingMode.PER_HEAD) {
    finalAmount = Number(execution.pricePerHeadBob ?? order.pricePerHeadBob ?? 0) * execution.farmHeadCount;
  } else {
    finalAmount = Number(pricePerKg) * netWeight;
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
    throw new AppError(409, "La liquidación ya está confirmada", "SETTLEMENT_CONFIRMED");
  }

  const order = execution.salesOrder;
  const finalAmount = Number(execution.settlement.finalAmountBob);
  const settledAt = execution.settlement.settledAt;
  // El ingreso se reconoce en el mes del despacho.
  await assertPeriodOpen(prisma, farmId, execution.executedAt);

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
    if (existingInstallments > 0) {
      // Cuotas creadas al despachar (monto estimado): ajustarlas al monto real del matadero.
      const delta = finalAmount - execution.installments.reduce((s, i) => s + Number(i.amountBob), 0);
      if (Math.abs(delta) > 0.01) {
        const adjustable = [...execution.installments]
          .sort((a, b) => b.installmentNumber - a.installmentNumber)
          .find((i) => i.status !== PaymentInstallmentStatus.PAID);
        if (adjustable) {
          await tx.salePaymentInstallment.update({
            where: { id: adjustable.id },
            data: { amountBob: round2(Math.max(Number(adjustable.amountBob) + delta, Number(adjustable.paidAmountBob))) },
          });
        }
      }
    }
    if (existingInstallments === 0) {
      if (order.paymentStructure === PaymentStructure.INSTALLMENTS && order.installmentCount) {
        const count = order.installmentCount;
        // Cuotas redondeadas a centavos; la última absorbe la diferencia para que sumen exacto.
        const amountEach = Math.floor((finalAmount / count) * 100) / 100;
        for (let i = 0; i < count; i++) {
          const dueDate = installmentDueDates?.[i]
            ? new Date(installmentDueDates[i])
            : new Date(settledAt.getTime() + (i + 1) * 30 * 24 * 60 * 60 * 1000);
          await tx.salePaymentInstallment.create({
            data: {
              saleExecutionId: executionId,
              installmentNumber: i + 1,
              dueDate,
              amountBob: i === count - 1 ? round2(finalAmount - amountEach * (count - 1)) : amountEach,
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
    const dispatchedHeads = orderExecutions.reduce((s, e) => s + e.farmHeadCount, 0);
    if (allSettled && dispatchedHeads >= order.plannedHeadCount) {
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
  const execution = await prisma.saleExecution.findFirst({
    where: { id: executionId, farmId },
    include: {
      customer: { select: { name: true } },
      settlement: true,
      installments: true,
      paymentRecords: { select: { amountBob: true } },
    },
  });
  if (!execution) return null;

  const EPS = 0.01;
  const alreadyPaid = execution.paymentRecords.reduce((s, p) => s + Number(p.amountBob), 0);
  const openInstallments = execution.installments
    .filter((i) => i.status !== PaymentInstallmentStatus.PAID)
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime() || a.installmentNumber - b.installmentNumber);
  if (data.installmentId) {
    const inst = execution.installments.find((i) => i.id === data.installmentId);
    if (!inst) throw new AppError(400, "La cuota no pertenece a esta venta", "INVALID_INSTALLMENT");
    if (data.amountBob > Number(inst.amountBob) - Number(inst.paidAmountBob) + EPS) {
      throw new AppError(400, "El cobro supera el saldo de la cuota", "PAYMENT_EXCEEDS_BALANCE");
    }
  } else if (openInstallments.length > 0) {
    const due = openInstallments.reduce((s, i) => s + (Number(i.amountBob) - Number(i.paidAmountBob)), 0);
    if (data.amountBob > due + EPS) {
      throw new AppError(400, `El cobro supera el saldo pendiente (Bs ${round2(due)})`, "PAYMENT_EXCEEDS_BALANCE");
    }
  } else {
    if (execution.settlement?.status !== SaleSettlementStatus.CONFIRMED) {
      throw new AppError(409, "Confirma la liquidación antes de registrar el cobro", "SETTLEMENT_REQUIRED");
    }
    if (data.amountBob > Number(execution.settlement.finalAmountBob) - alreadyPaid + EPS) {
      throw new AppError(400, "El cobro supera el saldo de la venta", "PAYMENT_EXCEEDS_BALANCE");
    }
  }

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

    // Imputación: la cuota indicada o, si no se indica, las pendientes más antiguas primero (FIFO).
    const targets = data.installmentId
      ? execution.installments.filter((i) => i.id === data.installmentId)
      : openInstallments;
    let remaining = data.amountBob;
    for (const inst of targets) {
      if (remaining <= EPS) break;
      const due = round2(Number(inst.amountBob) - Number(inst.paidAmountBob));
      if (due <= 0) continue;
      const applied = Math.min(due, remaining);
      const newPaid = round2(Number(inst.paidAmountBob) + applied);
      const status = newPaid >= Number(inst.amountBob) - EPS ? PaymentInstallmentStatus.PAID : PaymentInstallmentStatus.PARTIAL;
      await tx.salePaymentInstallment.update({
        where: { id: inst.id },
        data: {
          paidAmountBob: newPaid,
          status,
          paidAt: status === PaymentInstallmentStatus.PAID ? paidAt : inst.paidAt,
          paymentMethod: data.paymentMethod,
          paymentReference: data.paymentReference ?? inst.paymentReference,
        },
      });
      remaining = round2(remaining - applied);
    }

    // El cobro entra a caja para que el flujo financiero cuadre con las ventas.
    const cashAccountId = await resolveCashAccountId(tx, farmId, data.cashAccountId ?? null);
    await postCashMovement(tx, {
      farmId,
      cashAccountId,
      direction: CashDirection.IN,
      source: CashSource.SALE_PAYMENT,
      amountBob: data.amountBob,
      concept: `Cobro de venta — ${execution.customer.name}`,
      occurredAt: paidAt,
      salePaymentId: record.id,
      paymentMethod: data.paymentMethod,
      reference: data.paymentReference ?? null,
    });

    return record;
  });
}

export async function listReceivables(farmId: string) {
  // Cuotas vencidas sin ningún pago pasan a OVERDUE (las parciales conservan su estado y saldo).
  await prisma.salePaymentInstallment.updateMany({
    where: {
      saleExecution: { farmId },
      status: PaymentInstallmentStatus.PENDING,
      dueDate: { lt: new Date() },
    },
    data: { status: PaymentInstallmentStatus.OVERDUE },
  });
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
    originSenasagCode: farm?.senasagCode ?? null,
    originOwnerName: farm?.ownerName ?? null,
    originLocation: [farm?.department, farm?.city].filter(Boolean).join("/") || farm?.country || null,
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

/**
 * Anula un despacho cargado por error: devuelve las cabezas a sus lotes, revierte el costo asignado
 * y deja el pedido como antes. Solo si aún no tiene liquidación confirmada ni cobros.
 */
export async function voidExecution(farmId: string, executionId: string, reason: string, userId?: string) {
  const execution = await prisma.saleExecution.findFirst({
    where: { id: executionId, farmId },
    include: { lines: { include: { costSnapshot: true } }, settlement: true, paymentRecords: true },
  });
  if (!execution) return null;
  if (execution.paymentRecords.length > 0) {
    throw new AppError(409, "El despacho ya tiene cobros registrados; no se puede anular", "EXECUTION_HAS_PAYMENTS");
  }
  if (execution.settlement?.status === SaleSettlementStatus.CONFIRMED) {
    throw new AppError(409, "La liquidación ya está confirmada; no se puede anular el despacho", "SETTLEMENT_CONFIRMED");
  }
  await assertPeriodOpen(prisma, farmId, execution.executedAt);

  return prisma.$transaction(async (tx) => {
    await returnHeadsToBatches(tx, farmId, execution.lines, `Despacho anulado: ${reason}`, executionId, userId);
    await tx.saleExecution.delete({ where: { id: executionId } });

    const order = await tx.salesOrder.findUniqueOrThrow({ where: { id: execution.salesOrderId } });
    const agg = await tx.saleExecution.aggregate({
      where: { salesOrderId: order.id },
      _sum: { farmHeadCount: true },
    });
    const heads = agg._sum.farmHeadCount ?? 0;
    const status =
      heads === 0
        ? SalesOrderStatus.CONFIRMED
        : heads >= order.plannedHeadCount
          ? SalesOrderStatus.DISPATCHED
          : SalesOrderStatus.PARTIALLY_DISPATCHED;
    await tx.salesOrder.update({ where: { id: order.id }, data: { status } });
    return { voided: true, salesOrderId: order.id, orderStatus: status };
  });
}

/** Devuelve a sus lotes las cabezas de un despacho y revierte el costo que se les asignó. */
export async function returnHeadsToBatches(
  tx: DbTx,
  farmId: string,
  lines: { batchId: string; headCount: number; costSnapshot: { totalCostBob: Num } | null }[],
  note: string,
  executionId: string,
  userId?: string,
) {
  for (const line of lines) {
    const batch = await tx.animalBatch.findUniqueOrThrow({ where: { id: line.batchId } });
    await tx.animalBatch.update({
      where: { id: line.batchId },
      data: {
        currentQuantity: { increment: line.headCount },
        allocatedCostBob: { decrement: line.costSnapshot?.totalCostBob ?? 0 },
        // Un lote que quedó en 0 por esta venta vuelve a estar activo (sin corral: hay que reubicarlo).
        ...(batch.status === BatchStatus.SOLD ? { status: BatchStatus.ACTIVE, closedAt: null } : {}),
      },
    });
    await logBatchActivity(tx, {
      farmId,
      batchId: line.batchId,
      action: "QUANTITY_UPDATED",
      userId,
      notes: note,
      details: { voidedExecutionId: executionId, headCount: line.headCount },
    });
  }
}
