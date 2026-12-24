import { apiFetch, getApiBase, readJson as json } from "@/lib/api";
import type {
  AgingTotals,
  CashAccount,
  CashFlow,
  CashMovement,
  CustomerStatement,
  Expense,
  FinanceOverview,
  PayableRow,
  ProfitAndLoss,
  Purchase,
  ReceivableAgingRow,
  Supplier,
} from "../types";

function url(farmId: string, path: string) {
  return `/farms/${farmId}${path}`;
}


function qs(params: Record<string, string | number | undefined>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : "";
}

// ── Proveedores ───────────────────────────────────────────────────────────────

export async function listSuppliers(farmId: string): Promise<Supplier[]> {
  return json(await apiFetch(url(farmId, "/suppliers")));
}

export async function createSupplier(farmId: string, body: Record<string, unknown>): Promise<Supplier> {
  return json(await apiFetch(url(farmId, "/suppliers"), { method: "POST", json: body }));
}

export async function updateSupplier(farmId: string, id: string, body: Record<string, unknown>): Promise<Supplier> {
  return json(await apiFetch(url(farmId, `/suppliers/${id}`), { method: "PATCH", json: body }));
}

export async function deleteSupplier(farmId: string, id: string): Promise<void> {
  await json(await apiFetch(url(farmId, `/suppliers/${id}`), { method: "DELETE" }));
}

// ── Compras ───────────────────────────────────────────────────────────────────

export async function listPurchases(
  farmId: string,
  params: Record<string, string | undefined> = {},
): Promise<Purchase[]> {
  return json(await apiFetch(url(farmId, `/purchases${qs(params)}`)));
}

export async function createPurchase(farmId: string, body: Record<string, unknown>): Promise<Purchase> {
  return json(await apiFetch(url(farmId, "/purchases"), { method: "POST", json: body }));
}

export async function updatePurchase(farmId: string, id: string, body: Record<string, unknown>): Promise<Purchase> {
  return json(await apiFetch(url(farmId, `/purchases/${id}`), { method: "PATCH", json: body }));
}

export async function cancelPurchase(farmId: string, id: string): Promise<Purchase> {
  return json(await apiFetch(url(farmId, `/purchases/${id}/cancel`), { method: "POST" }));
}

export async function receivePurchase(farmId: string, id: string, body: Record<string, unknown>): Promise<Purchase> {
  return json(await apiFetch(url(farmId, `/purchases/${id}/receive`), { method: "POST", json: body }));
}

export async function payPurchase(farmId: string, id: string, body: Record<string, unknown>): Promise<Purchase> {
  return json(await apiFetch(url(farmId, `/purchases/${id}/payments`), { method: "POST", json: body }));
}

// ── Gastos ────────────────────────────────────────────────────────────────────

export async function listExpenses(
  farmId: string,
  params: Record<string, string | undefined> = {},
): Promise<Expense[]> {
  return json(await apiFetch(url(farmId, `/expenses${qs(params)}`)));
}

export async function createExpense(farmId: string, body: Record<string, unknown>): Promise<Expense> {
  return json(await apiFetch(url(farmId, "/expenses"), { method: "POST", json: body }));
}

export async function updateExpense(farmId: string, id: string, body: Record<string, unknown>): Promise<Expense> {
  return json(await apiFetch(url(farmId, `/expenses/${id}`), { method: "PATCH", json: body }));
}

export async function payExpense(farmId: string, id: string, body: Record<string, unknown>): Promise<Expense> {
  return json(await apiFetch(url(farmId, `/expenses/${id}/pay`), { method: "POST", json: body }));
}

export async function deleteExpense(farmId: string, id: string): Promise<void> {
  await json(await apiFetch(url(farmId, `/expenses/${id}`), { method: "DELETE" }));
}

// ── Caja y bancos ─────────────────────────────────────────────────────────────

export async function listCashAccounts(farmId: string): Promise<CashAccount[]> {
  return json(await apiFetch(url(farmId, "/cash-accounts")));
}

export async function createCashAccount(farmId: string, body: Record<string, unknown>): Promise<CashAccount> {
  return json(await apiFetch(url(farmId, "/cash-accounts"), { method: "POST", json: body }));
}

export async function updateCashAccount(
  farmId: string,
  id: string,
  body: Record<string, unknown>,
): Promise<CashAccount> {
  return json(await apiFetch(url(farmId, `/cash-accounts/${id}`), { method: "PATCH", json: body }));
}

export async function createAdjustment(farmId: string, id: string, body: Record<string, unknown>) {
  return json(await apiFetch(url(farmId, `/cash-accounts/${id}/adjustments`), { method: "POST", json: body }));
}

export async function transferCash(farmId: string, body: Record<string, unknown>) {
  return json(await apiFetch(url(farmId, "/cash-transfers"), { method: "POST", json: body }));
}

export async function listCashMovements(
  farmId: string,
  params: Record<string, string | undefined> = {},
): Promise<CashMovement[]> {
  return json(await apiFetch(url(farmId, `/cash-movements${qs(params)}`)));
}

// ── Reportes ──────────────────────────────────────────────────────────────────

export async function fetchOverview(farmId: string): Promise<FinanceOverview> {
  return json(await apiFetch(url(farmId, "/finance/overview")));
}

export async function fetchPnl(farmId: string, from?: string, to?: string): Promise<ProfitAndLoss> {
  return json(await apiFetch(url(farmId, `/finance/pnl${qs({ from, to })}`)));
}

export async function fetchCashFlow(farmId: string, from?: string, to?: string): Promise<CashFlow> {
  return json(await apiFetch(url(farmId, `/finance/cash-flow${qs({ from, to })}`)));
}

export async function fetchPayables(farmId: string): Promise<{ rows: PayableRow[]; totals: AgingTotals }> {
  return json(await apiFetch(url(farmId, "/finance/payables")));
}

export async function fetchReceivablesAging(farmId: string): Promise<{
  rows: ReceivableAgingRow[];
  byCustomer: { customerId: string; customerName: string; pendingBob: number; overdueBob: number }[];
  totals: AgingTotals;
}> {
  return json(await apiFetch(url(farmId, "/finance/receivables-aging")));
}

export async function fetchCustomerStatement(
  farmId: string,
  customerId: string,
  from?: string,
  to?: string,
): Promise<CustomerStatement> {
  return json(await apiFetch(url(farmId, `/finance/customers/${customerId}/statement${qs({ from, to })}`)));
}

export async function fetchCustomerCredit(farmId: string, customerId: string) {
  return json<{
    creditLimitBob: number;
    outstandingBob: number;
    availableCreditBob: number;
    overdueInstallments: number;
    blocked: boolean;
  }>(await apiFetch(url(farmId, `/finance/customers/${customerId}/credit`)));
}

/** Descarga un CSV autenticado sin salir de la sesión actual. */
export async function downloadCsv(
  farmId: string,
  report: "purchases" | "expenses" | "cash-movements" | "payables" | "receivables",
  params: Record<string, string | undefined> = {},
): Promise<void> {
  const res = await apiFetch(url(farmId, `/finance/export/${report}.csv${qs(params)}`));
  if (!res.ok) throw new Error(`No se pudo exportar (${res.status})`);
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = `${report}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

export { getApiBase };

// ── Contabilidad (Bolivia) ────────────────────────────────────────────────────

export type PurchaseBookRow = {
  n: number;
  source: "PURCHASE" | "EXPENSE";
  sourceId: string;
  date: string;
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
export type SalesBookRow = {
  n: number;
  id: string;
  date: string;
  invoiceNumber: string;
  authCode: string;
  nit: string;
  complement: string;
  name: string;
  totalBob: number;
  nonTaxableBob: number;
  subtotalBob: number;
  discountBob: number;
  baseBob: number;
  debitBob: number;
  status: "V" | "A";
};
export type BookTotals = { count: number; totalBob: number; nonTaxableBob: number; discountBob: number; baseBob: number };
export type PurchaseBook = { rows: PurchaseBookRow[]; totals: BookTotals & { creditBob: number; incomplete: number } };
export type SalesBook = { rows: SalesBookRow[]; totals: BookTotals & { debitBob: number; voided: number } };
export type VatSummary = {
  debitBob: number;
  creditBob: number;
  salesBaseBob: number;
  purchasesBaseBob: number;
  balanceBob: number;
  payableBob: number;
  creditCarryBob: number;
  salesInvoices: number;
  purchaseInvoices: number;
  incompletePurchaseInvoices: number;
};
export type BalanceSheet = {
  asOf: string;
  assets: {
    cashBob: number;
    accounts: { id: string; name: string; type: string; balanceBob: number }[];
    receivableBob: number;
    inventoryBob: number;
    inventoryByCategory: Record<string, number>;
    itemsWithoutCost: number;
    biologicalBob: number;
    activeBatches: number;
    totalBob: number;
  };
  liabilities: { payableBob: number; unpaidExpensesBob: number; totalBob: number };
  equityBob: number;
};
export type AccountingPeriod = {
  id: string;
  year: number;
  month: number;
  label: string;
  status: "OPEN" | "CLOSED";
  closedAt: string | null;
  reopenedAt: string | null;
  reopenReason: string | null;
  summary: {
    revenueBob: number;
    cogsBob: number;
    expensesBob: number;
    netProfitBob: number;
    headsSold: number;
    vat: VatSummary;
    notes: string | null;
  } | null;
};
export type SalesInvoice = {
  id: string;
  invoiceNumber: string;
  authCode: string | null;
  issuedAt: string;
  buyerNit: string;
  buyerName: string;
  totalBob: number;
  status: "VALID" | "VOIDED";
  voidReason: string | null;
  saleExecutionId: string | null;
  animalSaleId: string | null;
};

const ym = (year: number, month: number) => qs({ year, month });

export async function fetchPurchaseBook(farmId: string, year: number, month: number): Promise<PurchaseBook> {
  return json(await apiFetch(url(farmId, `/finance/tax-books/purchases${ym(year, month)}`)));
}
export async function fetchSalesBook(farmId: string, year: number, month: number): Promise<SalesBook> {
  return json(await apiFetch(url(farmId, `/finance/tax-books/sales${ym(year, month)}`)));
}
export async function fetchVatSummary(farmId: string, year: number, month: number): Promise<VatSummary> {
  return json(await apiFetch(url(farmId, `/finance/tax-books/vat${ym(year, month)}`)));
}
export async function fetchBalanceSheet(farmId: string): Promise<BalanceSheet> {
  return json(await apiFetch(url(farmId, "/finance/balance-sheet")));
}
export async function listPeriods(farmId: string): Promise<AccountingPeriod[]> {
  return json(await apiFetch(url(farmId, "/finance/periods")));
}
export async function closePeriod(farmId: string, body: { year: number; month: number; notes?: string }): Promise<AccountingPeriod> {
  return json(await apiFetch(url(farmId, "/finance/periods/close"), { method: "POST", json: body }));
}
export async function reopenPeriod(farmId: string, body: { year: number; month: number; reason: string }): Promise<AccountingPeriod> {
  return json(await apiFetch(url(farmId, "/finance/periods/reopen"), { method: "POST", json: body }));
}
export async function createSalesInvoice(farmId: string, body: Record<string, unknown>): Promise<SalesInvoice> {
  return json(await apiFetch(url(farmId, "/finance/sales-invoices"), { method: "POST", json: body }));
}
export async function voidSalesInvoice(farmId: string, id: string, reason: string): Promise<SalesInvoice> {
  return json(await apiFetch(url(farmId, `/finance/sales-invoices/${id}/void`), { method: "POST", json: { reason } }));
}

/** Descarga el Libro de Compras o de Ventas del mes (CSV con columnas del RCV del SIN). */
export async function downloadTaxBook(farmId: string, book: "compras" | "ventas", year: number, month: number): Promise<void> {
  const res = await apiFetch(url(farmId, `/finance/tax-books/${book}.csv${ym(year, month)}`));
  if (!res.ok) throw new Error(`No se pudo exportar (${res.status})`);
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = `libro_${book}_${year}${String(month).padStart(2, "0")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}
