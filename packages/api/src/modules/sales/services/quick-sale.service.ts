import { z } from "zod";
import {
  prisma,
  AllocationMode,
  BatchStatus,
  CashDirection,
  CashSource,
  CustomerType,
  PaymentInstallmentStatus,
  PaymentMethod,
  PaymentStructure,
  PaymentTrigger,
  PricingMode,
  SaleExecutionStatus,
  SaleSettlementStatus,
  SalesOrderStatus,
} from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { featureOn } from "../../../core/farm-features.js";
import { assertPeriodOpen } from "../../finance/services/accounting.service.js";
import { postCashMovement, resolveCashAccountId } from "../../finance/services/cash.service.js";
import { allocateHeads } from "./sales-allocation.service.js";
import { createBatchCostSnapshot } from "./sales-cost.service.js";
import { executionInclude, returnHeadsToBatches, sellBatchHeads } from "./sales.service.js";

/**
 * Venta simple: cuántos, de qué lote, a qué precio y si ya se cobró, en un solo paso. Por dentro deja el mismo
 * pedido, despacho, liquidación confirmada y cobro que el flujo completo, así márgenes, caja y cuentas por
 * cobrar cuadran igual. No pide guía GMA (si la granja la necesita, usa el flujo completo).
 */

const round2 = (n: number) => Math.round(n * 100) / 100;
const iso = z.string().datetime({ offset: true });

export const quickSaleSchema = z
  .object({
    batchId: z.string().min(1),
    headCount: z.number().int().positive(),
    /** Peso promedio por cabeza; obligatorio si se vende por kilo. */
    avgWeightKg: z.number().positive().max(400).optional(),
    pricingMode: z.enum([PricingMode.LIVE_WEIGHT, PricingMode.PER_HEAD, PricingMode.FIXED_TOTAL]),
    /** Bs por kg, por cabeza o total, según `pricingMode`. */
    price: z.number().positive(),
    customerId: z.string().optional(),
    /** Si no hay cliente registrado: se busca por nombre o se crea. Sin nada, "Venta directa". */
    customerName: z.string().trim().max(200).optional(),
    soldAt: iso.optional(),
    paid: z.boolean(),
    paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
    cashAccountId: z.string().optional(),
    /** Cuándo se cobra, si no se cobró en el momento. */
    dueDate: iso.optional(),
    notes: z.string().max(500).optional(),
  })
  .refine((d) => d.pricingMode !== PricingMode.LIVE_WEIGHT || d.avgWeightKg, {
    message: "Indica el peso promedio para vender por kilo",
    path: ["avgWeightKg"],
  });

export const voidQuickSaleSchema = z.object({ reason: z.string().trim().min(3, "Indica el motivo").max(300) });

async function resolveCustomer(farmId: string, customerId?: string, name?: string): Promise<string> {
  if (customerId) {
    const c = await prisma.customer.findFirst({ where: { id: customerId, farmId, isActive: true }, select: { id: true } });
    if (!c) throw new AppError(404, "Cliente no encontrado", "CUSTOMER_NOT_FOUND");
    return c.id;
  }
  const wanted = name?.trim() || "Venta directa";
  const found = await prisma.customer.findFirst({
    where: { farmId, isActive: true, name: { equals: wanted, mode: "insensitive" } },
    select: { id: true },
  });
  if (found) return found.id;
  const created = await prisma.customer.create({ data: { farmId, name: wanted, customerType: CustomerType.DIRECT } });
  return created.id;
}

export async function createQuickSale(farmId: string, data: z.infer<typeof quickSaleSchema>, userId?: string) {
  const soldAt = data.soldAt ? new Date(data.soldAt) : new Date();
  const batch = await prisma.animalBatch.findFirst({
    where: { id: data.batchId, farmId },
    select: { id: true, code: true, status: true, environmentId: true, withdrawalUntil: true, quarantineUntil: true },
  });
  if (!batch) throw new AppError(404, "Lote no encontrado", "BATCH_NOT_FOUND");
  if (batch.status !== BatchStatus.ACTIVE) throw new AppError(409, `El lote ${batch.code} no está activo`, "BATCH_NOT_ACTIVE");
  if (batch.quarantineUntil && batch.quarantineUntil > soldAt && (await featureOn(farmId, "quarantine"))) {
    throw new AppError(409, `El lote ${batch.code} está en cuarentena hasta el ${batch.quarantineUntil.toISOString().slice(0, 10)}`, "QUARANTINE_ACTIVE");
  }
  if (batch.withdrawalUntil && batch.withdrawalUntil > soldAt && (await featureOn(farmId, "withdrawal"))) {
    throw new AppError(409, `El lote ${batch.code} está en período de retiro hasta el ${batch.withdrawalUntil.toISOString().slice(0, 10)}`, "WITHDRAWAL_ACTIVE");
  }
  // Respeta las cabezas reservadas por pedidos del flujo completo.
  await allocateHeads(farmId, batch.environmentId, data.headCount, { manualLines: [{ batchId: batch.id, plannedHeadCount: data.headCount }] });

  const customerId = await resolveCustomer(farmId, data.customerId, data.customerName);
  const avg = data.avgWeightKg ?? 0;
  const totalWeight = round2(avg * data.headCount);
  const amount = round2(
    data.pricingMode === PricingMode.LIVE_WEIGHT ? data.price * totalWeight
      : data.pricingMode === PricingMode.PER_HEAD ? data.price * data.headCount
        : data.price,
  );
  const pricePerKg = data.pricingMode === PricingMode.LIVE_WEIGHT ? data.price : null;
  const pricePerHead = data.pricingMode === PricingMode.PER_HEAD ? data.price : null;

  return prisma.$transaction(async (tx) => {
    await assertPeriodOpen(tx, farmId, soldAt);
    const order = await tx.salesOrder.create({
      data: {
        farmId,
        customerId,
        environmentId: batch.environmentId,
        status: SalesOrderStatus.SETTLED,
        isQuick: true,
        allocationMode: AllocationMode.MANUAL_BATCHES,
        pricingMode: data.pricingMode,
        pricePerKgBob: pricePerKg,
        pricePerHeadBob: pricePerHead,
        plannedTotalAmountBob: data.pricingMode === PricingMode.FIXED_TOTAL ? amount : null,
        plannedHeadCount: data.headCount,
        plannedAvgWeightKg: avg || null,
        plannedDate: soldAt,
        paymentTrigger: PaymentTrigger.ON_DISPATCH,
        paymentStructure: PaymentStructure.SINGLE,
        notes: data.notes ?? null,
        lines: { create: [{ batchId: batch.id, plannedHeadCount: data.headCount, pricePerKgBob: pricePerKg }] },
      },
    });
    const execution = await tx.saleExecution.create({
      data: {
        farmId,
        salesOrderId: order.id,
        customerId,
        status: SaleExecutionStatus.SETTLED,
        executedAt: soldAt,
        pricingMode: data.pricingMode,
        pricePerKgBob: pricePerKg,
        pricePerHeadBob: pricePerHead,
        farmHeadCount: data.headCount,
        farmTotalWeightKg: totalWeight,
        farmAvgWeightKg: avg,
        shrinkPct: 0,
        farmNetWeightKg: totalWeight,
        estimatedAmountBob: amount,
        notes: data.notes ?? null,
      },
    });
    const line = await tx.saleExecutionLine.create({
      data: { saleExecutionId: execution.id, batchId: batch.id, headCount: data.headCount, grossWeightKg: totalWeight, netWeightKg: totalWeight, amountBob: amount },
    });
    await createBatchCostSnapshot(farmId, batch.id, data.headCount, line.id, amount, tx);
    await sellBatchHeads(tx, farmId, batch.id, data.headCount, userId);

    await tx.saleSettlement.create({
      data: {
        saleExecutionId: execution.id,
        status: SaleSettlementStatus.CONFIRMED,
        settledAt: soldAt,
        slaughterhouseGrossWeightKg: totalWeight,
        shrinkPct: 0,
        slaughterhouseNetWeightKg: totalWeight,
        officialPricePerKgBob: pricePerKg ?? (totalWeight > 0 ? round2(amount / totalWeight) : 0),
        finalAmountBob: amount,
        weightDifferenceKg: 0,
        settlementNotes: "Venta simple",
      },
    });
    const installment = await tx.salePaymentInstallment.create({
      data: {
        saleExecutionId: execution.id,
        installmentNumber: 1,
        dueDate: data.paid ? soldAt : data.dueDate ? new Date(data.dueDate) : soldAt,
        amountBob: amount,
        paidAmountBob: data.paid ? amount : 0,
        status: data.paid ? PaymentInstallmentStatus.PAID : PaymentInstallmentStatus.PENDING,
        ...(data.paid ? { paidAt: soldAt, paymentMethod: data.paymentMethod } : {}),
      },
    });

    if (data.paid) {
      const record = await tx.salePaymentRecord.create({
        data: { saleExecutionId: execution.id, installmentId: installment.id, amountBob: amount, paymentMethod: data.paymentMethod, paidAt: soldAt },
      });
      const customer = await tx.customer.findUniqueOrThrow({ where: { id: customerId }, select: { name: true } });
      await postCashMovement(tx, {
        farmId,
        cashAccountId: await resolveCashAccountId(tx, farmId, data.cashAccountId ?? null),
        direction: CashDirection.IN,
        source: CashSource.SALE_PAYMENT,
        amountBob: amount,
        concept: `Venta — ${customer.name} (${data.headCount} cab. lote ${batch.code})`,
        occurredAt: soldAt,
        salePaymentId: record.id,
        paymentMethod: data.paymentMethod,
        createdById: userId,
      });
    }

    return tx.saleExecution.findUniqueOrThrow({ where: { id: execution.id }, include: executionInclude });
  });
}

export async function listQuickSales(farmId: string) {
  return prisma.saleExecution.findMany({
    where: { farmId, salesOrder: { isQuick: true } },
    include: executionInclude,
    orderBy: { executedAt: "desc" },
    take: 100,
  });
}

/** Anula una venta simple cargada por error: devuelve el dinero a la caja (como contrapartida) y las cabezas al lote. */
export async function voidQuickSale(farmId: string, executionId: string, reason: string, userId?: string) {
  const execution = await prisma.saleExecution.findFirst({
    where: { id: executionId, farmId, salesOrder: { isQuick: true } },
    include: { lines: { include: { costSnapshot: true } }, paymentRecords: true, invoices: { select: { id: true } }, customer: { select: { name: true } } },
  });
  if (!execution) return null;
  if (execution.invoices.length > 0) {
    throw new AppError(409, "La venta tiene factura emitida: anula la factura primero", "SALE_HAS_INVOICE");
  }
  await assertPeriodOpen(prisma, farmId, execution.executedAt);

  return prisma.$transaction(async (tx) => {
    for (const p of execution.paymentRecords) {
      const cash = await tx.cashMovement.findFirst({ where: { farmId, salePaymentId: p.id }, select: { cashAccountId: true } });
      if (!cash) continue;
      await postCashMovement(tx, {
        farmId,
        cashAccountId: cash.cashAccountId,
        direction: CashDirection.OUT,
        source: CashSource.ADJUSTMENT,
        amountBob: Number(p.amountBob),
        concept: `Anulación de venta — ${execution.customer.name}: ${reason}`,
        createdById: userId,
      });
    }
    await returnHeadsToBatches(tx, farmId, execution.lines, `Venta anulada: ${reason}`, executionId, userId);
    await tx.salePaymentRecord.deleteMany({ where: { saleExecutionId: executionId } });
    await tx.salePaymentInstallment.deleteMany({ where: { saleExecutionId: executionId } });
    await tx.saleSettlement.deleteMany({ where: { saleExecutionId: executionId } });
    await tx.saleExecution.delete({ where: { id: executionId } });
    await tx.salesOrder.update({ where: { id: execution.salesOrderId }, data: { status: SalesOrderStatus.CANCELLED, notes: `Anulada: ${reason}` } });
    return { voided: true };
  });
}
