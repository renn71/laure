import { apiFetch, readJson as json } from "@/lib/api";
import type { InventorySettingKey, InventorySettings, InventorySettingsPayload } from "@/features/warehouses/types";

export type PlanInterval = "MONTHLY" | "YEARLY";
export type SubscriptionStatus = "TRIALING" | "ACTIVE" | "PAST_DUE" | "SUSPENDED" | "CANCELLED";
export type InvoiceStatus = "DRAFT" | "ISSUED" | "PAID" | "OVERDUE" | "VOID";

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  TRIALING: "En prueba",
  ACTIVE: "Activa",
  PAST_DUE: "En mora",
  SUSPENDED: "Suspendida",
  CANCELLED: "Cancelada",
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: "Borrador",
  ISSUED: "Emitida",
  PAID: "Pagada",
  OVERDUE: "Vencida",
  VOID: "Anulada",
};

export type Plan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceBob: number;
  interval: PlanInterval;
  trialDays: number;
  maxUsers: number | null;
  maxAnimals: number | null;
  maxBarns: number | null;
  features: string[] | null;
  isActive: boolean;
  sortOrder: number;
  _count?: { subscriptions: number };
};

export type Subscription = {
  id: string;
  farmId: string;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  priceBob: number;
  notes: string | null;
  farm: { id: string; name: string; city: string };
  plan: Plan;
  invoices: PlatformInvoice[];
};

export type PlatformInvoice = {
  id: string;
  number: string;
  status: InvoiceStatus;
  periodStart: string;
  periodEnd: string;
  issuedAt: string;
  dueDate: string;
  amountBob: number;
  paidAmountBob: number;
  paidAt: string | null;
  /** La granja avisó que pagó (desde Mi plan); falta confirmar el cobro. */
  reportedAt?: string | null;
  reportedMethod?: "CASH" | "TRANSFER" | "CHECK" | "DEPOSIT" | "OTHER" | null;
  reportedReference?: string | null;
  reportedNote?: string | null;
  isOverdue?: boolean;
  subscription?: { farm: { id: string; name: string }; plan: { name: string } };
};

export type PlatformMetrics = {
  farms: number;
  activeFarms: number;
  users: number;
  subscriptions: { total: number; byStatus: Record<string, number> };
  mrrBob: number;
  arrBob: number;
  collectedThisMonthBob: number;
  paidInvoicesThisMonth: number;
  openReceivableBob: number;
  openInvoices: number;
};


export async function fetchMetrics(): Promise<PlatformMetrics> {
  return json(await apiFetch("/admin/metrics"));
}

export async function listPlans(includeInactive = true): Promise<Plan[]> {
  return json(await apiFetch(`/admin/plans?includeInactive=${includeInactive}`));
}

export async function createPlan(body: Record<string, unknown>): Promise<Plan> {
  return json(await apiFetch("/admin/plans", { method: "POST", json: body }));
}

export async function updatePlan(id: string, body: Record<string, unknown>): Promise<Plan> {
  return json(await apiFetch(`/admin/plans/${id}`, { method: "PATCH", json: body }));
}

export async function listSubscriptions(): Promise<Subscription[]> {
  return json(await apiFetch("/admin/subscriptions"));
}

export async function assignPlan(farmId: string, body: Record<string, unknown>): Promise<Subscription> {
  return json(await apiFetch(`/admin/farms/${farmId}/subscription`, { method: "POST", json: body }));
}

export async function setSubscriptionStatus(farmId: string, status: SubscriptionStatus): Promise<Subscription> {
  return json(await apiFetch(`/admin/farms/${farmId}/subscription/status`, { method: "PATCH", json: { status } }));
}

export async function renewSubscription(farmId: string): Promise<Subscription> {
  return json(await apiFetch(`/admin/farms/${farmId}/subscription/renew`, { method: "POST" }));
}

export async function listInvoices(): Promise<PlatformInvoice[]> {
  return json(await apiFetch("/admin/invoices"));
}

export async function payInvoice(id: string, body: Record<string, unknown>): Promise<PlatformInvoice> {
  return json(await apiFetch(`/admin/invoices/${id}/pay`, { method: "POST", json: body }));
}

export async function runDunning(): Promise<{ markedOverdue: number; pastDue: number }> {
  return json(await apiFetch("/admin/billing/dunning", { method: "POST" }));
}

export type PlatformFarm = {
  id: string;
  name: string;
  city: string;
  country: string;
  createdAt: string;
  /** Módulos activos de la empresa. */
  modules: string[];
  users: number;
  plan: { id: string; name: string; status: SubscriptionStatus } | null;
};

export async function listFarms(): Promise<PlatformFarm[]> {
  return json(await apiFetch("/admin/farms"));
}

export type CreateFarmInput = {
  name: string;
  city?: string;
  modules?: string[];
  planId?: string;
  startTrial?: boolean;
  admin: { email: string; password: string; firstName: string; lastName: string };
};

export async function createFarm(body: CreateFarmInput): Promise<{ farm: { id: string; name: string; modules: string[] }; adminUserId: string }> {
  return json(await apiFetch("/admin/farms", { method: "POST", json: body }));
}

// ── Configuración de inventario de una granja (superadmin) ───────────────────

export async function getFarmInventorySettings(farmId: string): Promise<InventorySettingsPayload & { defaults: InventorySettings }> {
  const res = await apiFetch(`/admin/farms/${farmId}/inventory-settings`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function saveFarmInventorySettings(
  farmId: string,
  body: { settings?: Partial<InventorySettings>; locks?: InventorySettingKey[] },
): Promise<InventorySettingsPayload> {
  const res = await apiFetch(`/admin/farms/${farmId}/inventory-settings`, { method: "PUT", json: body });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    throw new Error(j.message ?? j.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}
