import { apiFetch } from "@/lib/api";
import type { BatchMarginRow, CostReference, Customer, CustomerType, PaymentMethod, ReceivableRow, SaleExecution, SalesOrder } from "../types";

function url(farmId: string, path: string) {
  return `/farms/${farmId}${path}`;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    const body = j as { error?: string; message?: string; code?: string };
    const msg = body.message ?? body.error ?? `HTTP ${res.status}`;
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function listCustomers(farmId: string): Promise<Customer[]> {
  return json(await apiFetch(url(farmId, "/customers")));
}

export async function createCustomer(farmId: string, body: Partial<Customer> & { name: string; customerType: CustomerType }): Promise<Customer> {
  return json(await apiFetch(url(farmId, "/customers"), { method: "POST", json: body }));
}

export async function updateCustomer(farmId: string, id: string, body: Partial<Customer>): Promise<Customer> {
  return json(await apiFetch(url(farmId, `/customers/${id}`), { method: "PATCH", json: body }));
}

export async function deleteCustomer(farmId: string, id: string): Promise<void> {
  await json(await apiFetch(url(farmId, `/customers/${id}`), { method: "DELETE" }));
}

export async function listSalesOrders(farmId: string): Promise<SalesOrder[]> {
  return json(await apiFetch(url(farmId, "/sales-orders")));
}

export async function getSalesOrder(farmId: string, id: string): Promise<SalesOrder> {
  return json(await apiFetch(url(farmId, `/sales-orders/${id}`)));
}

export async function createSalesOrder(farmId: string, body: Record<string, unknown>): Promise<SalesOrder> {
  return json(await apiFetch(url(farmId, "/sales-orders"), { method: "POST", json: body }));
}

export async function confirmSalesOrder(farmId: string, id: string): Promise<SalesOrder> {
  return json(await apiFetch(url(farmId, `/sales-orders/${id}/confirm`), { method: "POST" }));
}

export async function cancelSalesOrder(farmId: string, id: string): Promise<SalesOrder> {
  return json(await apiFetch(url(farmId, `/sales-orders/${id}/cancel`), { method: "POST" }));
}

export async function fetchCostReference(farmId: string, params: Record<string, string | number>): Promise<CostReference> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) qs.set(k, String(v));
  return json(await apiFetch(url(farmId, `/sales-orders/cost-reference?${qs}`)));
}

export async function dispatchOrder(farmId: string, orderId: string, body: Record<string, unknown>): Promise<SaleExecution> {
  return json(await apiFetch(url(farmId, `/sales-orders/${orderId}/dispatch`), { method: "POST", json: body }));
}

export async function getGmaPrefill(farmId: string, orderId: string): Promise<Record<string, unknown>> {
  return json(await apiFetch(url(farmId, `/sales-orders/${orderId}/gma-prefill`)));
}

export async function listExecutions(farmId: string): Promise<SaleExecution[]> {
  return json(await apiFetch(url(farmId, "/sale-executions")));
}

export async function getExecution(farmId: string, id: string): Promise<SaleExecution> {
  return json(await apiFetch(url(farmId, `/sale-executions/${id}`)));
}

export async function createSettlement(farmId: string, executionId: string, body: Record<string, unknown>) {
  return json(await apiFetch(url(farmId, `/sale-executions/${executionId}/settlement`), { method: "POST", json: body }));
}

export async function confirmSettlement(farmId: string, executionId: string, body?: { installmentDueDates?: string[] }) {
  return json(await apiFetch(url(farmId, `/sale-executions/${executionId}/settlement/confirm`), { method: "POST", json: body ?? {} }));
}

export async function recordPayment(farmId: string, executionId: string, body: {
  amountBob: number;
  paymentMethod: PaymentMethod;
  installmentId?: string;
  paymentReference?: string;
  notes?: string;
}) {
  return json(await apiFetch(url(farmId, `/sale-executions/${executionId}/payments`), { method: "POST", json: body }));
}

export async function listReceivables(farmId: string): Promise<ReceivableRow[]> {
  return json(await apiFetch(url(farmId, "/sales/receivables")));
}

export async function getBatchEconomics(farmId: string, batchId: string) {
  return json(await apiFetch(url(farmId, `/batches/${batchId}/economics`)));
}

export async function getBatchMarginReport(farmId: string, from?: string, to?: string): Promise<BatchMarginRow[]> {
  const qs = new URLSearchParams();
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  const q = qs.toString();
  return json(await apiFetch(url(farmId, `/reports/batch-margin${q ? `?${q}` : ""}`)));
}
