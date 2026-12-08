import {
  prisma,
  Prisma,
  PayableStatus,
  PaymentInstallmentStatus,
  PurchaseStatus,
  SalesInvoiceStatus,
  BatchStatus,
} from "@greeet/database";
import type { z } from "zod";
import { AppError } from "../../../core/errors.js";
import { avgUnitCostByItem } from "../../../lib/food-cost.js";
import { computeBatchCosts } from "../../sales/services/sales-cost.service.js";
import { getProfitAndLoss } from "./finance-reports.service.js";
import type { createSalesInvoiceSchema, voidSalesInvoiceSchema } from "../schemas/finance.schema.js";

type Db = Prisma.TransactionClient | typeof prisma;

const round2 = (n: number) => Number(n.toFixed(2));
/** Alícuota del IVA en Bolivia (incluida en el precio facturado). */
export const IVA_RATE = 0.13;
/** Bolivia no tiene horario de verano: UTC−4 todo el año. */
const BO_OFFSET_MS = 4 * 3_600_000;

/** Año y mes contable (hora de Bolivia) de una fecha. */
export function periodOf(date: Date): { year: number; month: number } {
  const local = new Date(date.getTime() - BO_OFFSET_MS);
  return { year: local.getUTCFullYear(), month: local.getUTCMonth() + 1 };
}

/** Inicio y fin (instantes UTC) del mes contable boliviano. */
export function monthRange(year: number, month: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, month - 1, 1) + BO_OFFSET_MS);
  const end = new Date(Date.UTC(year, month, 1) + BO_OFFSET_MS - 1);
  return { start, end };
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const monthLabel = (y: number, m: number) => `${MONTHS[m - 1]} ${y}`;

/**
 * Bloquea registrar o cambiar documentos con fecha en un mes cerrado.
 * Se llama desde caja, compras, gastos, ventas, descartes y facturas.
 */
export async function assertPeriodOpen(db: Db, farmId: string, ...dates: (Date | null | undefined)[]) {
  const keys = new Map<string, { year: number; month: number }>();
  for (const d of dates) {
    if (!d || Number.isNaN(d.getTime())) continue;
    const p = periodOf(d);
    keys.set(`${p.year}-${p.month}`, p);
  }
  if (keys.size === 0) return;
  const closed = await db.accountingPeriod.findFirst({
    where: { farmId, closedAt: { not: null }, OR: [...keys.values()].map((k) => ({ year: k.year, month: k.month })) },
    select: { year: true, month: true },
  });
  if (closed) {
    throw new AppError(
      409,
      `El mes de ${monthLabel(closed.year, closed.month)} está cerrado. Reábrelo en Finanzas → Cierre de mes para registrar o cambiar documentos de esa fecha.`,
      "PERIOD_CLOSED",
    );
  }
}

function parsePeriod(year: number, month: number) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new AppError(400, "Periodo inválido", "INVALID_PERIOD");
  }
  return monthRange(year, month);
}

// ── Libro de Compras ──────────────────────────────────────────────────────────

export type PurchaseBookRow = {
  n: number;
  source: "PURCHASE" | "EXPENSE";
  sourceId: string;
  date: Date;
  nit: string;
  name: string;
  authCode: string;
  invoiceNumber: string;
  totalBob: number;
  nonTaxableBob: number;
  subtotalBob: number;
  discountBob: number;
  baseBob: number;
  creditBob: number;
  missing: string[];
};

/** Compras y gastos con factura del mes: base del crédito fiscal (13 % del importe neto sujeto a IVA). */
export async function getPurchaseBook(farmId: string, year: number, month: number) {
  const { start, end } = parsePeriod(year, month);
  const [purchases, expenses] = await Promise.all([
    prisma.purchase.findMany({
      where: { farmId, purchasedAt: { gte: start, lte: end }, status: { not: PurchaseStatus.CANCELLED }, invoiceNumber: { not: null } },
      include: { supplier: { select: { name: true, legalName: true, nit: true } } },
      orderBy: { purchasedAt: "asc" },
    }),
    prisma.expense.findMany({
      where: { farmId, incurredAt: { gte: start, lte: end }, invoiceNumber: { not: null } },
      include: { supplier: { select: { name: true, legalName: true, nit: true } } },
      orderBy: { incurredAt: "asc" },
    }),
  ]);

  const raw: Omit<PurchaseBookRow, "n">[] = [
    ...purchases
      .filter((p) => p.invoiceNumber?.trim())
      .map((p) => {
        const totalBob = round2(Number(p.subtotalBob) + Number(p.taxBob));
        const nonTaxableBob = round2(Math.min(Number(p.invoiceNonTaxableBob), totalBob));
        const subtotalBob = round2(totalBob - nonTaxableBob);
        const discountBob = round2(Math.min(Number(p.discountBob), subtotalBob));
        const baseBob = round2(subtotalBob - discountBob);
        const nit = p.supplier.nit ?? "";
        return {
          source: "PURCHASE" as const,
          sourceId: p.id,
          date: p.purchasedAt,
          nit,
          name: p.supplier.legalName || p.supplier.name,
          authCode: p.invoiceAuthCode ?? "",
          invoiceNumber: p.invoiceNumber!.trim(),
          totalBob,
          nonTaxableBob,
          subtotalBob,
          discountBob,
          baseBob,
          creditBob: round2(baseBob * IVA_RATE),
          missing: [!nit && "NIT del proveedor", !p.invoiceAuthCode && "código de autorización"].filter(Boolean) as string[],
        };
      }),
    ...expenses
      .filter((e) => e.invoiceNumber?.trim())
      .map((e) => {
        const totalBob = round2(Number(e.amountBob));
        const nonTaxableBob = round2(Math.min(Number(e.invoiceNonTaxableBob), totalBob));
        const baseBob = round2(totalBob - nonTaxableBob);
        const nit = e.invoiceNit || e.supplier?.nit || "";
        return {
          source: "EXPENSE" as const,
          sourceId: e.id,
          date: e.incurredAt,
          nit,
          name: e.invoiceName || e.supplier?.legalName || e.supplier?.name || e.concept,
          authCode: e.invoiceAuthCode ?? "",
          invoiceNumber: e.invoiceNumber!.trim(),
          totalBob,
          nonTaxableBob,
          subtotalBob: baseBob,
          discountBob: 0,
          baseBob,
          creditBob: round2(baseBob * IVA_RATE),
          missing: [!nit && "NIT del emisor", !e.invoiceAuthCode && "código de autorización"].filter(Boolean) as string[],
        };
      }),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  const rows: PurchaseBookRow[] = raw.map((r, i) => ({ n: i + 1, ...r }));
  const sum = (k: "totalBob" | "baseBob" | "creditBob" | "nonTaxableBob" | "discountBob") => round2(rows.reduce((a, r) => a + r[k], 0));
  return {
    period: { year, month, from: start, to: end },
    rows,
    totals: {
      count: rows.length,
      totalBob: sum("totalBob"),
      nonTaxableBob: sum("nonTaxableBob"),
      discountBob: sum("discountBob"),
      baseBob: sum("baseBob"),
      creditBob: sum("creditBob"),
      incomplete: rows.filter((r) => r.missing.length > 0).length,
    },
  };
}

// ── Libro de Ventas ───────────────────────────────────────────────────────────

/** Facturas de venta registradas en el mes. Las anuladas van con importes en cero (criterio del SIN). */
export async function getSalesBook(farmId: string, year: number, month: number) {
  const { start, end } = parsePeriod(year, month);
  const invoices = await prisma.salesInvoice.findMany({
    where: { farmId, issuedAt: { gte: start, lte: end } },
    orderBy: [{ issuedAt: "asc" }, { invoiceNumber: "asc" }],
  });
  const rows = invoices.map((inv, i) => {
    const voided = inv.status === SalesInvoiceStatus.VOIDED;
    const totalBob = voided ? 0 : round2(Number(inv.totalBob));
    const nonTaxableBob = voided ? 0 : round2(Math.min(Number(inv.nonTaxableBob), totalBob));
    const subtotalBob = round2(totalBob - nonTaxableBob);
    const discountBob = voided ? 0 : round2(Math.min(Number(inv.discountBob), subtotalBob));
    const baseBob = round2(subtotalBob - discountBob);
    return {
      n: i + 1,
      id: inv.id,
      date: inv.issuedAt,
      invoiceNumber: inv.invoiceNumber,
      authCode: inv.authCode ?? "",
      nit: inv.buyerNit,
      complement: inv.buyerComplement ?? "",
      name: inv.buyerName,
      totalBob,
      nonTaxableBob,
      subtotalBob,
      discountBob,
      baseBob,
      debitBob: round2(baseBob * IVA_RATE),
      status: voided ? ("A" as const) : ("V" as const),
      saleExecutionId: inv.saleExecutionId,
      animalSaleId: inv.animalSaleId,
    };
  });
  const sum = (k: "totalBob" | "baseBob" | "debitBob" | "nonTaxableBob" | "discountBob") => round2(rows.reduce((a, r) => a + r[k], 0));
  return {
    period: { year, month, from: start, to: end },
    rows,
    totals: {
      count: rows.length,
      voided: rows.filter((r) => r.status === "A").length,
      totalBob: sum("totalBob"),
      nonTaxableBob: sum("nonTaxableBob"),
      discountBob: sum("discountBob"),
      baseBob: sum("baseBob"),
      debitBob: sum("debitBob"),
    },
  };
}

/** Liquidación del IVA del mes: débito fiscal − crédito fiscal (sin arrastre del saldo a favor de meses anteriores). */
export async function getVatSummary(farmId: string, year: number, month: number) {
  const [purchases, sales] = await Promise.all([getPurchaseBook(farmId, year, month), getSalesBook(farmId, year, month)]);
  const balance = round2(sales.totals.debitBob - purchases.totals.creditBob);
  return {
    period: { year, month },
    debitBob: sales.totals.debitBob,
    creditBob: purchases.totals.creditBob,
    salesBaseBob: sales.totals.baseBob,
    purchasesBaseBob: purchases.totals.baseBob,
    /** Positivo: impuesto a pagar. Negativo: saldo a favor del contribuyente. */
    balanceBob: balance,
    payableBob: Math.max(balance, 0),
    creditCarryBob: Math.max(-balance, 0),
    salesInvoices: sales.totals.count,
    purchaseInvoices: purchases.totals.count,
    incompletePurchaseInvoices: purchases.totals.incomplete,
  };
}

// ── Facturas de venta ─────────────────────────────────────────────────────────

export async function listSalesInvoices(farmId: string, year?: number, month?: number) {
  const range = year && month ? parsePeriod(year, month) : null;
  return prisma.salesInvoice.findMany({
    where: { farmId, ...(range ? { issuedAt: { gte: range.start, lte: range.end } } : {}) },
    include: {
      customer: { select: { id: true, name: true } },
      saleExecution: { select: { id: true, executedAt: true, farmHeadCount: true } },
      animalSale: { select: { id: true, soldAt: true, animal: { select: { earTag: true } } } },
    },
    orderBy: { issuedAt: "desc" },
    take: 500,
  });
}

export async function createSalesInvoice(farmId: string, body: z.infer<typeof createSalesInvoiceSchema>, userId: string) {
  const issuedAt = new Date(body.issuedAt);
  if (issuedAt.getTime() > Date.now() + 86_400_000) {
    throw new AppError(400, "La fecha de la factura no puede ser futura", "FUTURE_DATE");
  }
  if (body.discountBob + body.nonTaxableBob > body.totalBob) {
    throw new AppError(400, "Descuentos e importes no sujetos superan el total", "INVALID_AMOUNTS");
  }
  return prisma.$transaction(async (tx) => {
    await assertPeriodOpen(tx, farmId, issuedAt);
    let customerId = body.customerId ?? null;
    if (body.saleExecutionId) {
      const ex = await tx.saleExecution.findFirst({ where: { id: body.saleExecutionId, farmId }, select: { customerId: true } });
      if (!ex) throw new AppError(404, "Despacho no encontrado", "EXECUTION_NOT_FOUND");
      customerId ??= ex.customerId;
    }
    if (body.animalSaleId) {
      const s = await tx.animalSale.findFirst({ where: { id: body.animalSaleId, farmId }, select: { customerId: true } });
      if (!s) throw new AppError(404, "Venta de descarte no encontrada", "ANIMAL_SALE_NOT_FOUND");
      customerId ??= s.customerId;
    }
    if (customerId) {
      const c = await tx.customer.findFirst({ where: { id: customerId, farmId }, select: { id: true } });
      if (!c) throw new AppError(404, "Cliente no encontrado", "CUSTOMER_NOT_FOUND");
    }
    const dup = await tx.salesInvoice.findFirst({
      where: { farmId, invoiceNumber: body.invoiceNumber.trim(), authCode: body.authCode?.trim() || null },
      select: { id: true },
    });
    if (dup) throw new AppError(409, "Ya registraste una factura con ese número y código de autorización", "INVOICE_DUPLICATE");

    return tx.salesInvoice.create({
      data: {
        farmId,
        customerId,
        saleExecutionId: body.saleExecutionId ?? null,
        animalSaleId: body.animalSaleId ?? null,
        invoiceNumber: body.invoiceNumber.trim(),
        authCode: body.authCode?.trim() || null,
        issuedAt,
        buyerNit: body.buyerNit.trim(),
        buyerComplement: body.buyerComplement?.trim() || null,
        buyerName: body.buyerName.trim(),
        totalBob: round2(body.totalBob),
        discountBob: round2(body.discountBob),
        nonTaxableBob: round2(body.nonTaxableBob),
        notes: body.notes,
        createdById: userId,
      },
    });
  });
}

export async function voidSalesInvoice(farmId: string, id: string, body: z.infer<typeof voidSalesInvoiceSchema>) {
  return prisma.$transaction(async (tx) => {
    const inv = await tx.salesInvoice.findFirst({ where: { id, farmId } });
    if (!inv) throw new AppError(404, "Factura no encontrada", "INVOICE_NOT_FOUND");
    if (inv.status === SalesInvoiceStatus.VOIDED) throw new AppError(409, "La factura ya está anulada", "INVOICE_ALREADY_VOIDED");
    await assertPeriodOpen(tx, farmId, inv.issuedAt);
    return tx.salesInvoice.update({
      where: { id },
      data: { status: SalesInvoiceStatus.VOIDED, voidedAt: new Date(), voidReason: body.reason },
    });
  });
}

// ── Estado de situación ───────────────────────────────────────────────────────

/**
 * Estado de situación simplificado a hoy: caja y bancos, cuentas por cobrar, inventario de insumos a costo
 * promedio y lotes en producción a su costo acumulado (activo biológico), contra cuentas por pagar y gastos
 * pendientes. El patrimonio es la diferencia.
 */
export async function getBalanceSheet(farmId: string) {
  const [accounts, receivables, payables, unpaidExpenses, items, batches] = await Promise.all([
    prisma.cashAccount.findMany({ where: { farmId, isActive: true }, select: { id: true, name: true, type: true, balanceBob: true } }),
    prisma.salePaymentInstallment.aggregate({
      where: { saleExecution: { farmId }, status: { not: PaymentInstallmentStatus.PAID } },
      _sum: { amountBob: true, paidAmountBob: true },
    }),
    prisma.payableInstallment.aggregate({
      where: { farmId, status: { not: PayableStatus.PAID }, purchase: { status: { not: PurchaseStatus.CANCELLED } } },
      _sum: { amountBob: true, paidAmountBob: true },
    }),
    prisma.expense.aggregate({ where: { farmId, isPaid: false }, _sum: { amountBob: true } }),
    prisma.inventoryItem.findMany({ where: { farmId, stock: { gt: 0 } }, select: { id: true, category: true, stock: true } }),
    prisma.animalBatch.findMany({ where: { farmId, status: BatchStatus.ACTIVE, currentQuantity: { gt: 0 } }, select: { id: true } }),
  ]);

  const costs = await avgUnitCostByItem(farmId, items.map((i) => i.id));
  const inventoryByCategory: Record<string, number> = {};
  let inventoryBob = 0;
  let itemsWithoutCost = 0;
  for (const i of items) {
    const c = costs.get(i.id);
    if (c == null) {
      itemsWithoutCost++;
      continue;
    }
    const v = i.stock * c;
    inventoryBob += v;
    inventoryByCategory[i.category] = round2((inventoryByCategory[i.category] ?? 0) + v);
  }

  let biologicalBob = 0;
  for (const b of batches) {
    try {
      biologicalBob += (await computeBatchCosts(farmId, b.id)).totalCostBob;
    } catch {
      // Un lote sin datos de costo no bloquea el reporte.
    }
  }

  const cashBob = round2(accounts.reduce((a, c) => a + Number(c.balanceBob), 0));
  const receivableBob = round2(Number(receivables._sum.amountBob ?? 0) - Number(receivables._sum.paidAmountBob ?? 0));
  const payableBob = round2(Number(payables._sum.amountBob ?? 0) - Number(payables._sum.paidAmountBob ?? 0));
  const unpaidExpensesBob = round2(Number(unpaidExpenses._sum.amountBob ?? 0));
  const assetsBob = round2(cashBob + receivableBob + inventoryBob + biologicalBob);
  const liabilitiesBob = round2(payableBob + unpaidExpensesBob);

  return {
    asOf: new Date(),
    assets: {
      cashBob,
      accounts: accounts.map((a) => ({ ...a, balanceBob: round2(Number(a.balanceBob)) })),
      receivableBob,
      inventoryBob: round2(inventoryBob),
      inventoryByCategory,
      itemsWithoutCost,
      biologicalBob: round2(biologicalBob),
      activeBatches: batches.length,
      totalBob: assetsBob,
    },
    liabilities: { payableBob, unpaidExpensesBob, totalBob: liabilitiesBob },
    equityBob: round2(assetsBob - liabilitiesBob),
  };
}

// ── Cierre de mes ─────────────────────────────────────────────────────────────

export async function listPeriods(farmId: string, year?: number) {
  const rows = await prisma.accountingPeriod.findMany({
    where: { farmId, ...(year ? { year } : {}) },
    orderBy: [{ year: "desc" }, { month: "desc" }],
  });
  return rows.map((r) => ({ ...r, status: r.closedAt ? ("CLOSED" as const) : ("OPEN" as const), label: monthLabel(r.year, r.month) }));
}

export async function closePeriod(farmId: string, year: number, month: number, userId: string, notes?: string) {
  const { start, end } = parsePeriod(year, month);
  if (end.getTime() > Date.now()) {
    throw new AppError(400, "Solo se cierra un mes que ya terminó", "PERIOD_NOT_FINISHED");
  }
  const existing = await prisma.accountingPeriod.findUnique({ where: { farmId_year_month: { farmId, year, month } } });
  if (existing?.closedAt) throw new AppError(409, `${monthLabel(year, month)} ya está cerrado`, "PERIOD_ALREADY_CLOSED");

  // No se cierra un mes dejando abierto uno anterior con movimientos: el orden contable importa.
  const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  const prevRange = monthRange(prev.year, prev.month);
  const prevClosed = await prisma.accountingPeriod.findUnique({ where: { farmId_year_month: { farmId, ...prev } } });
  if (!prevClosed?.closedAt) {
    const prevActivity = await prisma.cashMovement.count({ where: { farmId, occurredAt: { gte: prevRange.start, lte: prevRange.end } } });
    const anyClosed = await prisma.accountingPeriod.count({ where: { farmId, closedAt: { not: null } } });
    if (prevActivity > 0 && anyClosed > 0) {
      throw new AppError(409, `Cierra primero ${monthLabel(prev.year, prev.month)}`, "PREVIOUS_PERIOD_OPEN");
    }
  }

  const [pnl, vat, accounts] = await Promise.all([
    getProfitAndLoss(farmId, start.toISOString(), end.toISOString()),
    getVatSummary(farmId, year, month),
    prisma.cashAccount.findMany({ where: { farmId }, select: { id: true, name: true } }),
  ]);
  // Saldo de cada cuenta al cierre = último movimiento del mes o anterior.
  const balances = await Promise.all(
    accounts.map(async (a) => {
      const last = await prisma.cashMovement.findFirst({
        where: { cashAccountId: a.id, occurredAt: { lte: end } },
        orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
        select: { balanceAfterBob: true },
      });
      return { accountId: a.id, name: a.name, balanceBob: last ? round2(Number(last.balanceAfterBob)) : null };
    }),
  );
  const summary = {
    revenueBob: pnl.revenue.totalBob,
    cogsBob: pnl.cogs.totalBob,
    expensesBob: pnl.expenses.totalBob,
    netProfitBob: pnl.result.netProfitBob,
    headsSold: pnl.revenue.headsSold,
    vat,
    cashBalances: balances,
    notes: notes ?? null,
  };

  const data = { closedAt: new Date(), closedById: userId, summary: summary as unknown as Prisma.InputJsonValue };
  return prisma.accountingPeriod.upsert({
    where: { farmId_year_month: { farmId, year, month } },
    create: { farmId, year, month, ...data },
    update: data,
  });
}

export async function reopenPeriod(farmId: string, year: number, month: number, userId: string, reason: string) {
  parsePeriod(year, month);
  const p = await prisma.accountingPeriod.findUnique({ where: { farmId_year_month: { farmId, year, month } } });
  if (!p?.closedAt) throw new AppError(409, `${monthLabel(year, month)} no está cerrado`, "PERIOD_NOT_CLOSED");
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  const nextClosed = await prisma.accountingPeriod.findUnique({ where: { farmId_year_month: { farmId, ...next } } });
  if (nextClosed?.closedAt) throw new AppError(409, `Reabre primero ${monthLabel(next.year, next.month)}`, "NEXT_PERIOD_CLOSED");
  return prisma.accountingPeriod.update({
    where: { id: p.id },
    data: { closedAt: null, closedById: null, reopenedAt: new Date(), reopenedById: userId, reopenReason: reason },
  });
}
