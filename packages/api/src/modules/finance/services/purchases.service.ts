import { assertPeriodOpen } from "./accounting.service.js";
import {
  prisma,
  CashDirection,
  CashSource,
  FoodBagStatus,
  MovementType,
  PayableStatus,
  PaymentTerms,
  PurchaseStatus,
  Prisma,
  type PaymentMethod,
} from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { kgPerUnit } from "../../../lib/food-cost.js";
import type { z } from "zod";
import type {
  createSupplierSchema,
  updateSupplierSchema,
  createPurchaseSchema,
  updatePurchaseSchema,
  purchasePaymentSchema,
  listPurchasesQuerySchema,
} from "../schemas/finance.schema.js";
import { periodRange, postCashMovement, resolveCashAccountId } from "./cash.service.js";
import { applyStockDelta, resolveWarehouse } from "../../warehouses/services/stock.service.js";
import { addToLot, trimLots } from "../../inventory/services/lots.service.js";

type DbTx = Prisma.TransactionClient;

const round2 = (n: number) => Number(n.toFixed(2));

const purchaseInclude = {
  supplier: { select: { id: true, name: true, supplierType: true } },
  cashAccount: { select: { id: true, name: true } },
  warehouse: { select: { id: true, name: true } },
  lines: { include: { item: { select: { id: true, name: true, unit: true, category: true } } } },
  installments: { orderBy: { installmentNumber: "asc" as const } },
  payments: { orderBy: { paidAt: "desc" as const } },
} as const;

// ── Proveedores ───────────────────────────────────────────────────────────────

export async function listSuppliers(farmId: string) {
  return prisma.supplier.findMany({
    where: { farmId },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
}

export async function getSupplier(farmId: string, id: string) {
  const supplier = await prisma.supplier.findFirst({
    where: { id, farmId },
    include: {
      purchases: {
        orderBy: { purchasedAt: "desc" },
        take: 20,
        select: { id: true, purchasedAt: true, totalBob: true, paidBob: true, status: true, terms: true },
      },
    },
  });
  if (!supplier) throw new AppError(404, "Proveedor no encontrado", "SUPPLIER_NOT_FOUND");
  return supplier;
}

export async function createSupplier(farmId: string, body: z.infer<typeof createSupplierSchema>) {
  return prisma.supplier.create({ data: { farmId, ...body, email: body.email || null } });
}

export async function updateSupplier(farmId: string, id: string, body: z.infer<typeof updateSupplierSchema>) {
  const existing = await prisma.supplier.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Proveedor no encontrado", "SUPPLIER_NOT_FOUND");
  return prisma.supplier.update({
    where: { id },
    data: { ...body, ...(body.email !== undefined ? { email: body.email || null } : {}) },
  });
}

export async function deleteSupplier(farmId: string, id: string) {
  const supplier = await prisma.supplier.findFirst({
    where: { id, farmId },
    include: { _count: { select: { purchases: true, expenses: true } } },
  });
  if (!supplier) throw new AppError(404, "Proveedor no encontrado", "SUPPLIER_NOT_FOUND");
  if (supplier._count.purchases > 0 || supplier._count.expenses > 0) {
    return prisma.supplier.update({ where: { id }, data: { isActive: false } });
  }
  await prisma.supplier.delete({ where: { id } });
  return { ok: true };
}

// ── Compras ───────────────────────────────────────────────────────────────────

function computeTotals(
  lines: z.infer<typeof createPurchaseSchema>["lines"],
  discountBob: number,
  taxBob: number,
) {
  const subtotalBob = round2(lines.reduce((acc, l) => acc + l.quantity * l.unitCostBob, 0));
  const totalBob = round2(subtotalBob - discountBob + taxBob);
  if (totalBob < 0) throw new AppError(400, "El descuento supera el total de la compra", "INVALID_TOTAL");
  return { subtotalBob, totalBob };
}

function buildInstallments(total: number, count: number, from: Date, creditDays: number) {
  const base = round2(total / count);
  return Array.from({ length: count }, (_, i) => {
    const dueDate = new Date(from);
    // La primera cuota vence a `creditDays`; las siguientes, cada 30 días.
    dueDate.setDate(dueDate.getDate() + creditDays + i * 30);
    const amountBob = i === count - 1 ? round2(total - base * (count - 1)) : base;
    return { installmentNumber: i + 1, dueDate, amountBob };
  });
}

/** Ingresa la compra al inventario: stock, movimiento y bolsas de alimento. */
async function applyStock(
  tx: DbTx,
  farmId: string,
  warehouseId: string,
  purchaseId: string,
  lines: Array<{ itemId: string | null; quantity: number; unitCostBob: number; bagWeightKg: number | null; description: string; lotNumber: string | null; expiresAt: Date | null }>,
  userId: string | null,
  purchasedAt: Date,
) {
  for (const line of lines) {
    if (!line.itemId) continue;
    const item = await tx.inventoryItem.findFirst({ where: { id: line.itemId, farmId } });
    if (!item) throw new AppError(404, `Insumo no encontrado: ${line.description}`, "ITEM_NOT_FOUND");

    const balanceAfter = await applyStockDelta(tx, { farmId, warehouseId, itemId: item.id, delta: line.quantity });
    if (line.lotNumber && line.expiresAt) {
      await addToLot(tx, { farmId, itemId: item.id, lotNumber: line.lotNumber, expiresAt: line.expiresAt, quantity: line.quantity });
    }
    await tx.inventoryMovement.create({
      data: {
        lotNumber: line.lotNumber,
        farmId,
        itemId: item.id,
        warehouseId,
        userId: userId ?? undefined,
        type: MovementType.ENTRY,
        quantity: line.quantity,
        balanceAfter,
        unitCostBob: line.unitCostBob,
        notes: `Compra ${purchaseId}`,
        recordedAt: purchasedAt,
      },
    });

    if (line.bagWeightKg && line.bagWeightKg > 0) {
      const last = await tx.foodBag.findFirst({
        where: { farmId, itemId: item.id },
        orderBy: { bagNumber: "desc" },
        select: { bagNumber: true },
      });
      let bagNumber = (last?.bagNumber ?? 0) + 1;
      // Si el insumo se mide en kg (o t, qq) la cantidad no es de bolsas: se divide por el peso de cada bolsa.
      const perUnit = kgPerUnit(item.unit, null);
      const bags = perUnit != null ? Math.round((line.quantity * perUnit) / line.bagWeightKg) : Math.round(line.quantity);
      for (let i = 0; i < bags; i += 1) {
        await tx.foodBag.create({
          data: {
            farmId,
            itemId: item.id,
            warehouseId,
            bagNumber: bagNumber++,
            weightKg: line.bagWeightKg,
            status: FoodBagStatus.SEALED,
            notes: `Compra ${purchaseId}`,
          },
        });
      }
    }
  }
}

export async function listPurchases(farmId: string, q: z.infer<typeof listPurchasesQuerySchema>) {
  const where: Prisma.PurchaseWhereInput = { farmId };
  if (q.from || q.to) {
    const { start, end } = periodRange(q.from, q.to);
    where.purchasedAt = { gte: start, lte: end };
  }
  if (q.supplierId) where.supplierId = q.supplierId;
  if (q.category) where.category = q.category;
  if (q.terms) where.terms = q.terms;

  return prisma.purchase.findMany({
    where,
    include: purchaseInclude,
    orderBy: { purchasedAt: "desc" },
    take: 300,
  });
}

export async function getPurchase(farmId: string, id: string) {
  const purchase = await prisma.purchase.findFirst({ where: { id, farmId }, include: purchaseInclude });
  if (!purchase) throw new AppError(404, "Compra no encontrada", "PURCHASE_NOT_FOUND");
  return purchase;
}

/**
 * Crea la compra ya recepcionada: suma stock, asienta caja si es contado
 * y genera cuotas por pagar si es a crédito.
 */
export async function createPurchase(
  farmId: string,
  body: z.infer<typeof createPurchaseSchema>,
  userId: string,
) {
  const supplier = await prisma.supplier.findFirst({ where: { id: body.supplierId, farmId } });
  if (!supplier) throw new AppError(404, "Proveedor no encontrado", "SUPPLIER_NOT_FOUND");

  const { subtotalBob, totalBob } = computeTotals(body.lines, body.discountBob, body.taxBob);
  const purchasedAt = new Date(body.purchasedAt);
  const isCash = body.terms === PaymentTerms.CASH;

  return prisma.$transaction(async (tx) => {
    await assertPeriodOpen(tx, farmId, purchasedAt);
    const cashAccountId = isCash ? await resolveCashAccountId(tx, farmId, body.cashAccountId) : null;
    const warehouse = body.appliesToStock ? await resolveWarehouse(tx, farmId, body.warehouseId) : null;

    const purchase = await tx.purchase.create({
      data: {
        farmId,
        supplierId: body.supplierId,
        cashAccountId,
        category: body.category,
        status: PurchaseStatus.RECEIVED,
        documentNumber: body.documentNumber,
        invoiceNumber: body.invoiceNumber,
        invoiceAuthCode: body.invoiceAuthCode,
        invoiceNonTaxableBob: body.invoiceNonTaxableBob,
        purchasedAt,
        terms: body.terms,
        creditDays: body.creditDays,
        installmentCount: isCash ? 1 : body.installmentCount,
        subtotalBob,
        discountBob: body.discountBob,
        taxBob: body.taxBob,
        totalBob,
        paidBob: isCash ? totalBob : 0,
        appliesToStock: body.appliesToStock,
        warehouseId: warehouse?.id ?? null,
        notes: body.notes,
        createdById: userId,
        lines: {
          create: body.lines.map((l) => ({
            itemId: l.itemId,
            description: l.description,
            quantity: l.quantity,
            unit: l.unit,
            unitCostBob: l.unitCostBob,
            totalBob: round2(l.quantity * l.unitCostBob),
            bagWeightKg: l.bagWeightKg,
            lotNumber: l.lotNumber,
            expiresAt: l.expiresAt ? new Date(l.expiresAt) : undefined,
          })),
        },
      },
      include: { lines: true },
    });

    if (warehouse) {
      await applyStock(
        tx,
        farmId,
        warehouse.id,
        purchase.id,
        purchase.lines.map((l) => ({
          itemId: l.itemId,
          quantity: l.quantity,
          unitCostBob: Number(l.unitCostBob),
          bagWeightKg: l.bagWeightKg,
          description: l.description,
          lotNumber: l.lotNumber,
          expiresAt: l.expiresAt,
        })),
        userId,
        purchasedAt,
      );
    }

    if (isCash) {
      await tx.purchasePayment.create({
        data: {
          farmId,
          purchaseId: purchase.id,
          cashAccountId,
          amountBob: totalBob,
          paymentMethod: body.paymentMethod as PaymentMethod,
          paidAt: purchasedAt,
          notes: "Pago al contado",
        },
      });
      await postCashMovement(tx, {
        farmId,
        cashAccountId,
        direction: CashDirection.OUT,
        source: CashSource.PURCHASE_PAYMENT,
        amountBob: totalBob,
        concept: `Compra contado — ${supplier.name}`,
        occurredAt: purchasedAt,
        purchaseId: purchase.id,
        paymentMethod: body.paymentMethod as PaymentMethod,
        reference: body.invoiceNumber ?? body.documentNumber,
        createdById: userId,
      });
    } else {
      await tx.payableInstallment.createMany({
        data: buildInstallments(totalBob, body.installmentCount, purchasedAt, body.creditDays).map((i) => ({
          farmId,
          purchaseId: purchase.id,
          ...i,
        })),
      });
    }

    return tx.purchase.findUniqueOrThrow({ where: { id: purchase.id }, include: purchaseInclude });
  });
}

export async function updatePurchase(farmId: string, id: string, body: z.infer<typeof updatePurchaseSchema>) {
  const purchase = await prisma.purchase.findFirst({ where: { id, farmId } });
  if (!purchase) throw new AppError(404, "Compra no encontrada", "PURCHASE_NOT_FOUND");
  await assertPeriodOpen(prisma, farmId, purchase.purchasedAt, body.purchasedAt ? new Date(body.purchasedAt) : null);
  // Los datos de la factura (Libro de Compras) se pueden completar aunque la compra ya esté pagada.
  const invoiceData = {
    invoiceNumber: body.invoiceNumber,
    invoiceAuthCode: body.invoiceAuthCode,
    invoiceNonTaxableBob: body.invoiceNonTaxableBob,
    notes: body.notes,
  };
  const onlyInvoice = body.documentNumber === undefined && body.purchasedAt === undefined;
  if (Number(purchase.paidBob) > 0 && onlyInvoice) {
    return prisma.purchase.update({ where: { id }, data: invoiceData, include: purchaseInclude });
  }
  if (Number(purchase.paidBob) > 0) {
    throw new AppError(409, "La compra ya tiene pagos; solo se pueden completar los datos de la factura", "PURCHASE_HAS_PAYMENTS");
  }
  // La fecha define el kardex y los vencimientos: con stock ingresado o cuotas no se cambia (se anula y se rehace).
  if (body.purchasedAt && new Date(body.purchasedAt).getTime() !== purchase.purchasedAt.getTime() && (purchase.appliesToStock || purchase.terms !== "CASH")) {
    throw new AppError(409, "No se puede cambiar la fecha de una compra con stock o cuotas; anúlala y regístrala de nuevo", "PURCHASE_DATE_LOCKED");
  }
  return prisma.purchase.update({
    where: { id },
    data: {
      documentNumber: body.documentNumber,
      ...invoiceData,
      ...(body.purchasedAt ? { purchasedAt: new Date(body.purchasedAt) } : {}),
    },
    include: purchaseInclude,
  });
}

export async function cancelPurchase(farmId: string, id: string, userId: string) {
  const purchase = await prisma.purchase.findFirst({
    where: { id, farmId },
    include: { lines: true, supplier: true, payments: true },
  });
  if (!purchase) throw new AppError(404, "Compra no encontrada", "PURCHASE_NOT_FOUND");
  if (purchase.status === PurchaseStatus.CANCELLED) return purchase;
  await assertPeriodOpen(prisma, farmId, purchase.purchasedAt);

  return prisma.$transaction(async (tx) => {
    // Bolsas de alimento creadas por la compra: si alguna ya se abrió, la compra ya se usó y no se anula.
    const bags = await tx.foodBag.findMany({ where: { farmId, notes: `Compra ${purchase.id}` }, select: { id: true, status: true } });
    if (bags.some((b) => b.status !== FoodBagStatus.SEALED)) {
      throw new AppError(409, "Ya se abrieron bolsas de esta compra; registra una devolución o ajuste en vez de anularla", "PURCHASE_ALREADY_USED");
    }
    if (bags.length > 0) await tx.foodBag.deleteMany({ where: { id: { in: bags.map((b) => b.id) } } });

    // Revierte stock ingresado.
    if (purchase.appliesToStock) {
      for (const line of purchase.lines) {
        if (!line.itemId) continue;
        // Sale del mismo almacén donde ingresó; si ya se consumió, el almacén queda en negativo y se ve en el kardex.
        const warehouse = await resolveWarehouse(tx, farmId, purchase.warehouseId).catch(() => resolveWarehouse(tx, farmId, null));
        const balanceAfter = await applyStockDelta(tx, {
          farmId, warehouseId: warehouse.id, itemId: line.itemId, delta: -line.quantity, allowNegative: true,
        });
        // La anulación saca del lote que trajo la compra.
        if (line.lotNumber) {
          const lot = await tx.inventoryLot.findFirst({ where: { itemId: line.itemId, lotNumber: line.lotNumber, closedAt: null } });
          if (lot) {
            const left = Math.max(0, lot.quantity - line.quantity);
            await tx.inventoryLot.update({ where: { id: lot.id }, data: { quantity: left, closedAt: left === 0 ? new Date() : null } });
          }
        }
        await trimLots(tx, line.itemId);
        await tx.inventoryMovement.create({
          data: {
            farmId,
            itemId: line.itemId,
            warehouseId: warehouse.id,
            userId,
            type: MovementType.EXIT,
            quantity: line.quantity,
            balanceAfter,
            notes: `Anulación de compra ${purchase.id}`,
          },
        });
      }
    }

    // Devuelve cada pago a la cuenta de la que salió (contado o cuotas pagadas desde distintas cuentas).
    const byAccount = new Map<string, number>();
    for (const p of purchase.payments) {
      if (!p.cashAccountId) continue;
      byAccount.set(p.cashAccountId, round2((byAccount.get(p.cashAccountId) ?? 0) + Number(p.amountBob)));
    }
    for (const [cashAccountId, amountBob] of byAccount) {
      if (amountBob <= 0) continue;
      await postCashMovement(tx, {
        farmId,
        cashAccountId,
        direction: CashDirection.IN,
        source: CashSource.ADJUSTMENT,
        amountBob,
        concept: `Anulación de compra — ${purchase.supplier.name}`,
        purchaseId: purchase.id,
        createdById: userId,
      });
    }
    await tx.purchasePayment.updateMany({
      where: { purchaseId: purchase.id },
      data: { notes: "Revertido por anulación de la compra" },
    });
    await tx.payableInstallment.deleteMany({ where: { purchaseId: purchase.id } });
    return tx.purchase.update({
      where: { id },
      data: { status: PurchaseStatus.CANCELLED, paidBob: 0 },
      include: purchaseInclude,
    });
  });
}

/** Registra un pago a proveedor e imputa cuotas (FIFO si no se indica una). */
export async function recordPurchasePayment(
  farmId: string,
  purchaseId: string,
  body: z.infer<typeof purchasePaymentSchema>,
  userId: string,
) {
  const purchase = await prisma.purchase.findFirst({
    where: { id: purchaseId, farmId },
    include: { installments: { orderBy: { installmentNumber: "asc" } }, supplier: true },
  });
  if (!purchase) throw new AppError(404, "Compra no encontrada", "PURCHASE_NOT_FOUND");
  if (purchase.status === PurchaseStatus.CANCELLED) {
    throw new AppError(409, "La compra está anulada", "PURCHASE_CANCELLED");
  }
  const pending = round2(Number(purchase.totalBob) - Number(purchase.paidBob));
  if (body.amountBob > pending + 0.01) {
    throw new AppError(400, `El pago excede el saldo pendiente (Bs ${pending})`, "PAYMENT_EXCEEDS_BALANCE");
  }
  const paidAt = body.paidAt ? new Date(body.paidAt) : new Date();

  return prisma.$transaction(async (tx) => {
    const cashAccountId = await resolveCashAccountId(tx, farmId, body.cashAccountId ?? purchase.cashAccountId);

    await tx.purchasePayment.create({
      data: {
        farmId,
        purchaseId,
        installmentId: body.installmentId,
        cashAccountId,
        amountBob: body.amountBob,
        paymentMethod: body.paymentMethod as PaymentMethod,
        paymentReference: body.paymentReference,
        paidAt,
        notes: body.notes,
      },
    });

    // Imputación: cuota indicada primero, luego las pendientes más antiguas.
    let remaining = body.amountBob;
    const targets = body.installmentId
      ? purchase.installments.filter((i) => i.id === body.installmentId)
      : purchase.installments.filter((i) => i.status !== PayableStatus.PAID);

    for (const inst of targets) {
      if (remaining <= 0) break;
      const due = round2(Number(inst.amountBob) - Number(inst.paidAmountBob));
      if (due <= 0) continue;
      const applied = Math.min(due, remaining);
      const paidAmountBob = round2(Number(inst.paidAmountBob) + applied);
      const status = paidAmountBob >= Number(inst.amountBob) - 0.01 ? PayableStatus.PAID : PayableStatus.PARTIAL;
      await tx.payableInstallment.update({
        where: { id: inst.id },
        data: { paidAmountBob, status, paidAt: status === PayableStatus.PAID ? paidAt : null },
      });
      remaining = round2(remaining - applied);
    }

    await postCashMovement(tx, {
      farmId,
      cashAccountId,
      direction: CashDirection.OUT,
      source: CashSource.PURCHASE_PAYMENT,
      amountBob: body.amountBob,
      concept: `Pago a proveedor — ${purchase.supplier.name}`,
      occurredAt: paidAt,
      purchaseId,
      paymentMethod: body.paymentMethod as PaymentMethod,
      reference: body.paymentReference,
      createdById: userId,
    });

    await tx.purchase.update({
      where: { id: purchaseId },
      data: { paidBob: round2(Number(purchase.paidBob) + body.amountBob) },
    });

    return tx.purchase.findUniqueOrThrow({ where: { id: purchaseId }, include: purchaseInclude });
  });
}

/** Cuentas por pagar con antigüedad de saldo (aging). */
export async function listPayables(farmId: string) {
  const installments = await prisma.payableInstallment.findMany({
    where: { farmId, status: { not: PayableStatus.PAID }, purchase: { status: { not: PurchaseStatus.CANCELLED } } },
    include: {
      purchase: { select: { id: true, invoiceNumber: true, documentNumber: true, supplier: { select: { id: true, name: true } } } },
    },
    orderBy: { dueDate: "asc" },
  });

  const today = new Date();
  const buckets = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 };

  const rows = installments.map((i) => {
    const pendingBob = round2(Number(i.amountBob) - Number(i.paidAmountBob));
    const daysOverdue = Math.floor((today.getTime() - i.dueDate.getTime()) / 86_400_000);
    if (daysOverdue <= 0) buckets.current += pendingBob;
    else if (daysOverdue <= 30) buckets.d1_30 += pendingBob;
    else if (daysOverdue <= 60) buckets.d31_60 += pendingBob;
    else if (daysOverdue <= 90) buckets.d61_90 += pendingBob;
    else buckets.d90plus += pendingBob;

    return {
      installmentId: i.id,
      purchaseId: i.purchaseId,
      supplierId: i.purchase.supplier.id,
      supplierName: i.purchase.supplier.name,
      documentRef: i.purchase.invoiceNumber ?? i.purchase.documentNumber ?? null,
      installmentNumber: i.installmentNumber,
      dueDate: i.dueDate,
      amountBob: i.amountBob,
      paidAmountBob: i.paidAmountBob,
      pendingBob,
      daysOverdue: Math.max(0, daysOverdue),
      status: daysOverdue > 0 ? PayableStatus.OVERDUE : i.status,
    };
  });

  return {
    rows,
    totals: {
      pendingBob: round2(rows.reduce((a, r) => a + r.pendingBob, 0)),
      overdueBob: round2(rows.filter((r) => r.daysOverdue > 0).reduce((a, r) => a + r.pendingBob, 0)),
      aging: {
        current: round2(buckets.current),
        d1_30: round2(buckets.d1_30),
        d31_60: round2(buckets.d31_60),
        d61_90: round2(buckets.d61_90),
        d90plus: round2(buckets.d90plus),
      },
    },
  };
}
