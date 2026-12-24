import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant, assertAdmin, assertCan } from "../../../core/route-authz.js";
import { getFarmAccess, hasAnyPermission } from "../../../core/access.js";
import {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  listPurchases,
  getPurchase,
  createPurchase,
  updatePurchase,
  cancelPurchase, receivePurchase,
  recordPurchasePayment,
  listPayables,
} from "../services/purchases.service.js";
import {
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  payExpense,
  deleteExpense,
} from "../services/expenses.service.js";
import {
  listCashAccounts,
  getCashAccount,
  createCashAccount,
  updateCashAccount,
  deleteCashAccount,
  listCashMovements,
  createAdjustment,
  transferBetweenAccounts,
} from "../services/cash.service.js";
import {
  getProfitAndLoss,
  getCashFlow,
  getReceivablesAging,
  getCustomerStatement,
  getCustomerCredit,
  getFinanceOverview,
} from "../services/finance-reports.service.js";
import {
  createSupplierSchema,
  updateSupplierSchema,
  createPurchaseSchema,
  updatePurchaseSchema,
  purchasePaymentSchema, receivePurchaseSchema,
  listPurchasesQuerySchema,
  createExpenseSchema,
  updateExpenseSchema,
  payExpenseSchema,
  listExpensesQuerySchema,
  createCashAccountSchema,
  updateCashAccountSchema,
  cashAdjustmentSchema,
  cashTransferSchema,
  cashMovementsQuerySchema,
  periodQuerySchema,
} from "../schemas/finance.schema.js";
import { toCsv } from "../../../lib/csv.js";
import {
  getPurchaseBook,
  getSalesBook,
  getVatSummary,
  listSalesInvoices,
  createSalesInvoice,
  voidSalesInvoice,
  getBalanceSheet,
  listPeriods,
  closePeriod,
  reopenPeriod,
} from "../services/accounting.service.js";
import {
  periodParamsQuerySchema,
  optionalPeriodQuerySchema,
  createSalesInvoiceSchema,
  voidSalesInvoiceSchema,
  closePeriodSchema,
  reopenPeriodSchema,
} from "../schemas/finance.schema.js";

type FarmParams = { farmId: string };
type IdParams = { farmId: string; id: string };

/** Finanzas es un módulo administrativo: sólo FARM_ADMIN. */
async function adminFarm(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const { farmId } = req.params;
  if (!(await assertTenant(reply, req.claims!, farmId))) return null;
  if (!(await assertAdmin(reply, req.claims!, farmId))) return null;
  return farmId;
}

// ── Proveedores ───────────────────────────────────────────────────────────────

export async function listSuppliersHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await listSuppliers(farmId));
}

export async function getSupplierHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await getSupplier(farmId, req.params.id));
}

export async function createSupplierHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = createSupplierSchema.parse(req.body);
  return reply.code(201).send(await createSupplier(farmId, body));
}

export async function updateSupplierHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = updateSupplierSchema.parse(req.body);
  return reply.send(await updateSupplier(farmId, req.params.id, body));
}

export async function deleteSupplierHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await deleteSupplier(farmId, req.params.id));
}

// ── Compras ───────────────────────────────────────────────────────────────────

export async function listPurchasesHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = listPurchasesQuerySchema.parse(req.query ?? {});
  return reply.send(await listPurchases(farmId, q));
}

export async function getPurchaseHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await getPurchase(farmId, req.params.id));
}

export async function createPurchaseHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = createPurchaseSchema.parse(req.body);
  return reply.code(201).send(await createPurchase(farmId, body, req.claims!.sub));
}

export async function updatePurchaseHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = updatePurchaseSchema.parse(req.body);
  return reply.send(await updatePurchase(farmId, req.params.id, body));
}

export async function cancelPurchaseHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await cancelPurchase(farmId, req.params.id, req.claims!.sub));
}

export async function receivePurchaseHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await receivePurchase(farmId, req.params.id, receivePurchaseSchema.parse(req.body ?? {}), req.claims!.sub));
}

export async function purchasePaymentHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = purchasePaymentSchema.parse(req.body);
  return reply.code(201).send(await recordPurchasePayment(farmId, req.params.id, body, req.claims!.sub));
}

export async function payablesHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await listPayables(farmId));
}

// ── Gastos ────────────────────────────────────────────────────────────────────

export async function listExpensesHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = listExpensesQuerySchema.parse(req.query ?? {});
  return reply.send(await listExpenses(farmId, q));
}

export async function getExpenseHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await getExpense(farmId, req.params.id));
}

export async function createExpenseHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = createExpenseSchema.parse(req.body);
  return reply.code(201).send(await createExpense(farmId, body, req.claims!.sub));
}

export async function updateExpenseHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = updateExpenseSchema.parse(req.body);
  return reply.send(await updateExpense(farmId, req.params.id, body));
}

export async function payExpenseHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = payExpenseSchema.parse(req.body ?? {});
  return reply.send(await payExpense(farmId, req.params.id, body, req.claims!.sub));
}

export async function deleteExpenseHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await deleteExpense(farmId, req.params.id));
}

// ── Caja y bancos ─────────────────────────────────────────────────────────────

export async function listCashAccountsHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const accounts = await listCashAccounts(farmId);
  const access = await getFarmAccess(req.claims!.sub, farmId);
  if (access && hasAnyPermission(access, ["finance.cash.view"])) return reply.send(accounts);
  // Quien registra gastos o compras elige la cuenta, pero no ve cuánto dinero hay.
  return reply.send(accounts.filter((a) => a.isActive).map(({ id, farmId, name, type, currency, isDefault, isActive }) => ({ id, farmId, name, type, currency, isDefault, isActive, balanceBob: null })));
}

export async function getCashAccountHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await getCashAccount(farmId, req.params.id));
}

export async function createCashAccountHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = createCashAccountSchema.parse(req.body);
  return reply.code(201).send(await createCashAccount(farmId, body));
}

export async function updateCashAccountHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = updateCashAccountSchema.parse(req.body);
  return reply.send(await updateCashAccount(farmId, req.params.id, body));
}

export async function deleteCashAccountHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await deleteCashAccount(farmId, req.params.id));
}

export async function cashMovementsHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = cashMovementsQuerySchema.parse(req.query ?? {});
  return reply.send(await listCashMovements(farmId, q));
}

export async function cashAdjustmentHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = cashAdjustmentSchema.parse(req.body);
  return reply.code(201).send(await createAdjustment(farmId, req.params.id, body, req.claims!.sub));
}

export async function cashTransferHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = cashTransferSchema.parse(req.body);
  return reply.code(201).send(await transferBetweenAccounts(farmId, body, req.claims!.sub));
}

// ── Reportes financieros ──────────────────────────────────────────────────────

export async function overviewHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await getFinanceOverview(farmId));
}

export async function pnlHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = periodQuerySchema.parse(req.query ?? {});
  return reply.send(await getProfitAndLoss(farmId, q.from, q.to));
}

export async function cashFlowHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = periodQuerySchema.parse(req.query ?? {});
  return reply.send(await getCashFlow(farmId, q.from, q.to));
}

export async function receivablesAgingHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await getReceivablesAging(farmId));
}

export async function customerStatementHandler(
  req: FastifyRequest<{ Params: { farmId: string; customerId: string } }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = periodQuerySchema.parse(req.query ?? {});
  return reply.send(await getCustomerStatement(farmId, req.params.customerId, q.from, q.to));
}

export async function customerCreditHandler(
  req: FastifyRequest<{ Params: { farmId: string; customerId: string } }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await getCustomerCredit(farmId, req.params.customerId));
}

// ── Exportación CSV ───────────────────────────────────────────────────────────

const CSV_REPORTS = ["purchases", "expenses", "cash-movements", "payables", "receivables"] as const;
type CsvReport = (typeof CSV_REPORTS)[number];
const CSV_ACCESS: Record<CsvReport, string> = {
  purchases: "finance.purchases.view",
  expenses: "finance.expenses.view",
  "cash-movements": "finance.cash.view",
  payables: "finance.payables.view",
  receivables: "finance.receivables.view",
};

export async function exportCsvHandler(
  req: FastifyRequest<{ Params: { farmId: string; report: string } }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const report = req.params.report as CsvReport;
  if (!CSV_REPORTS.includes(report)) {
    return reply.code(404).send({ error: "Reporte no disponible", code: "REPORT_NOT_FOUND" });
  }
  if (!(await assertCan(reply, req.claims!, farmId, [CSV_ACCESS[report]]))) return;
  const q = periodQuerySchema.parse(req.query ?? {});

  let rows: Record<string, unknown>[] = [];
  if (report === "purchases") {
    const data = await listPurchases(farmId, listPurchasesQuerySchema.parse(req.query ?? {}));
    rows = data.map((p) => ({
      fecha: p.purchasedAt.toISOString().slice(0, 10),
      proveedor: p.supplier.name,
      categoria: p.category,
      documento: p.invoiceNumber ?? p.documentNumber ?? "",
      condicion: p.terms,
      total_bob: p.totalBob,
      pagado_bob: p.paidBob,
      saldo_bob: Number((Number(p.totalBob) - Number(p.paidBob)).toFixed(2)),
      estado: p.status,
    }));
  } else if (report === "expenses") {
    const data = await listExpenses(farmId, listExpensesQuerySchema.parse(req.query ?? {}));
    rows = data.map((e) => ({
      fecha: e.incurredAt.toISOString().slice(0, 10),
      rubro: e.type,
      concepto: e.concept,
      proveedor: e.supplier?.name ?? "",
      lote: e.batch?.code ?? "",
      condicion: e.terms,
      monto_bob: e.amountBob,
      pagado: e.isPaid ? "SI" : "NO",
    }));
  } else if (report === "cash-movements") {
    const data = await listCashMovements(farmId, cashMovementsQuerySchema.parse(req.query ?? {}));
    rows = data.map((m) => ({
      fecha: m.occurredAt.toISOString().slice(0, 10),
      cuenta: m.cashAccount.name,
      tipo: m.direction === "IN" ? "INGRESO" : "EGRESO",
      origen: m.source,
      concepto: m.concept,
      monto_bob: m.amountBob,
      saldo_bob: m.balanceAfterBob,
      referencia: m.reference ?? "",
    }));
  } else if (report === "payables") {
    const data = await listPayables(farmId);
    rows = data.rows.map((r) => ({
      proveedor: r.supplierName,
      documento: r.documentRef ?? "",
      cuota: r.installmentNumber,
      vence: r.dueDate.toISOString().slice(0, 10),
      monto_bob: r.amountBob,
      pagado_bob: r.paidAmountBob,
      saldo_bob: r.pendingBob,
      dias_vencido: r.daysOverdue,
    }));
  } else {
    const data = await getReceivablesAging(farmId);
    rows = data.rows.map((r) => ({
      cliente: r.customerName,
      cuota: r.installmentNumber,
      vence: r.dueDate.toISOString().slice(0, 10),
      monto_bob: r.amountBob,
      cobrado_bob: r.paidAmountBob,
      saldo_bob: r.pendingBob,
      dias_vencido: r.daysOverdue,
    }));
  }

  const suffix = q.from || q.to ? `_${(q.from ?? "").slice(0, 10)}_${(q.to ?? "").slice(0, 10)}` : "";
  return reply
    .header("Content-Type", "text/csv; charset=utf-8")
    .header("Content-Disposition", `attachment; filename="${report}${suffix}.csv"`)
    .send(toCsv(rows));
}

// ── Contabilidad: libros IVA, facturas de venta, estado de situación, cierre ──

const ymd = (d: Date) => {
  const l = new Date(d.getTime() - 4 * 3_600_000);
  return `${String(l.getUTCDate()).padStart(2, "0")}/${String(l.getUTCMonth() + 1).padStart(2, "0")}/${l.getUTCFullYear()}`;
};

export async function purchaseBookHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = periodParamsQuerySchema.parse(req.query ?? {});
  return reply.send(await getPurchaseBook(farmId, q.year, q.month));
}

export async function salesBookHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = periodParamsQuerySchema.parse(req.query ?? {});
  return reply.send(await getSalesBook(farmId, q.year, q.month));
}

export async function vatSummaryHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = periodParamsQuerySchema.parse(req.query ?? {});
  return reply.send(await getVatSummary(farmId, q.year, q.month));
}

/** Libros en CSV con las columnas del Registro de Compras y Ventas (RCV) del SIN. */
export async function taxBookCsvHandler(
  req: FastifyRequest<{ Params: FarmParams & { book: string } }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = periodParamsQuerySchema.parse(req.query ?? {});
  let rows: Record<string, unknown>[];
  if (req.params.book === "compras") {
    const b = await getPurchaseBook(farmId, q.year, q.month);
    rows = b.rows.map((r) => ({
      "Nº": r.n,
      "ESPECIFICACION": 1,
      "NIT PROVEEDOR": r.nit,
      "RAZON SOCIAL PROVEEDOR": r.name,
      "CODIGO DE AUTORIZACION": r.authCode,
      "NUMERO FACTURA": r.invoiceNumber,
      "NUMERO DUI/DIM": 0,
      "FECHA DE FACTURA/DUI/DIM": ymd(r.date),
      "IMPORTE TOTAL COMPRA": r.totalBob.toFixed(2),
      "IMPORTE NO SUJETO A CREDITO FISCAL": r.nonTaxableBob.toFixed(2),
      "SUBTOTAL": r.subtotalBob.toFixed(2),
      "DESCUENTOS, BONIFICACIONES Y REBAJAS": r.discountBob.toFixed(2),
      "IMPORTE BASE CF": r.baseBob.toFixed(2),
      "CREDITO FISCAL": r.creditBob.toFixed(2),
      "TIPO COMPRA": 1,
    }));
  } else if (req.params.book === "ventas") {
    const b = await getSalesBook(farmId, q.year, q.month);
    rows = b.rows.map((r) => ({
      "Nº": r.n,
      "ESPECIFICACION": 2,
      "FECHA DE LA FACTURA": ymd(r.date),
      "Nº DE LA FACTURA": r.invoiceNumber,
      "CODIGO DE AUTORIZACION": r.authCode,
      "NIT / CI CLIENTE": r.nit,
      "COMPLEMENTO": r.complement,
      "NOMBRE O RAZON SOCIAL": r.name,
      "IMPORTE TOTAL DE LA VENTA": r.totalBob.toFixed(2),
      "IMPORTE NO SUJETO A DEBITO FISCAL": r.nonTaxableBob.toFixed(2),
      "SUBTOTAL": r.subtotalBob.toFixed(2),
      "DESCUENTOS, BONIFICACIONES Y REBAJAS": r.discountBob.toFixed(2),
      "IMPORTE BASE PARA DEBITO FISCAL": r.baseBob.toFixed(2),
      "DEBITO FISCAL": r.debitBob.toFixed(2),
      "ESTADO": r.status,
      "TIPO DE VENTA": 0,
    }));
  } else {
    return reply.code(404).send({ error: "Libro no disponible", code: "REPORT_NOT_FOUND" });
  }
  const name = `libro_${req.params.book}_${q.year}${String(q.month).padStart(2, "0")}.csv`;
  return reply
    .header("Content-Type", "text/csv; charset=utf-8")
    .header("Content-Disposition", `attachment; filename="${name}"`)
    .send(toCsv(rows));
}

export async function listSalesInvoicesHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = optionalPeriodQuerySchema.parse(req.query ?? {});
  return reply.send(await listSalesInvoices(farmId, q.year, q.month));
}

export async function createSalesInvoiceHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = createSalesInvoiceSchema.parse(req.body);
  return reply.code(201).send(await createSalesInvoice(farmId, body, req.claims!.sub));
}

export async function voidSalesInvoiceHandler(req: FastifyRequest<{ Params: FarmParams & { id: string } }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = voidSalesInvoiceSchema.parse(req.body);
  return reply.send(await voidSalesInvoice(farmId, req.params.id, body));
}

export async function balanceSheetHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await getBalanceSheet(farmId));
}

export async function listPeriodsHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const q = optionalPeriodQuerySchema.parse(req.query ?? {});
  return reply.send(await listPeriods(farmId, q.year));
}

export async function closePeriodHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = closePeriodSchema.parse(req.body);
  return reply.send(await closePeriod(farmId, body.year, body.month, req.claims!.sub, body.notes));
}

export async function reopenPeriodHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = reopenPeriodSchema.parse(req.body);
  return reply.send(await reopenPeriod(farmId, body.year, body.month, req.claims!.sub, body.reason));
}
