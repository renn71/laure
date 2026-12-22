import { apiFetch, readJson as json } from "@/lib/api";
import type { InvoiceStatus, SubscriptionStatus } from "@/features/platform/lib/api";

export type PaymentInfo = { instructions: string; qrImage: string | null; contact: string };

export type FarmInvoice = {
  id: string;
  number: string;
  status: InvoiceStatus;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  amountBob: number | string;
  paidAmountBob: number | string;
  reportedAt: string | null;
  reportedReference: string | null;
};

type Usage = { used: number; limit: number | null; exceeded: boolean };

export type FarmSubscription = {
  subscription: null | {
    status: SubscriptionStatus;
    trialEndsAt: string | null;
    currentPeriodEnd: string;
    priceBob: number | string;
    daysLeft: number;
    plan: { name: string; interval: "MONTHLY" | "YEARLY"; description: string | null };
    invoices: FarmInvoice[];
  };
  usage: null | { users: Usage; animals: Usage; barns: Usage };
  paymentInfo: PaymentInfo;
};

export async function getFarmSubscription(farmId: string): Promise<FarmSubscription> {
  return json(await apiFetch(`/farms/${farmId}/subscription`));
}

export type ReportMethod = "TRANSFER" | "DEPOSIT" | "CASH" | "OTHER";

export async function reportPayment(
  farmId: string,
  invoiceId: string,
  body: { method: ReportMethod; reference: string; note?: string },
): Promise<FarmInvoice> {
  return json(await apiFetch(`/farms/${farmId}/subscription/invoices/${invoiceId}/report`, { method: "POST", json: body }));
}

export async function getPaymentInfo(): Promise<PaymentInfo> {
  return json(await apiFetch("/admin/billing/payment-info"));
}

export async function savePaymentInfo(body: PaymentInfo): Promise<PaymentInfo> {
  return json(await apiFetch("/admin/billing/payment-info", { method: "PUT", json: body }));
}

export async function runBillingCycle(): Promise<{ renewed: number; overdue: number; suspended: number }> {
  return json(await apiFetch("/admin/billing/run", { method: "POST" }));
}

export const unpaid = (i: FarmInvoice) => i.status === "ISSUED" || i.status === "OVERDUE";
export const balance = (i: FarmInvoice) => Number(i.amountBob) - Number(i.paidAmountBob);
