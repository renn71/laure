import { apiFetch, readJson } from "@/lib/api";

export type TreatmentPlan = {
  id: string;
  diagnosis: string | null;
  dose: number;
  applications: number;
  intervalDays: number;
  startDate: string;
  prescribedBy: string | null;
  notes: string | null;
  cancelledAt: string | null;
  createdAt: string;
  item: { name: string; unit: string; withdrawalDays: number | null };
  animal: { earTag: string } | null;
  batch: { code: string; currentQuantity: number } | null;
  tasks: { id: string; status: string; dueDate: string; completedAt: string | null }[];
};

export type ReorderRow = {
  id: string;
  name: string;
  unit: string;
  category: string;
  stock: number;
  minStock: number | null;
  used30d: number;
  onOrder: number;
  daysLeft: number | null;
  suggested: number;
};

export const listTreatmentPlans = async (farmId: string) =>
  readJson<TreatmentPlan[]>(await apiFetch(`/farms/${farmId}/treatment-plans`));

export const createTreatmentPlan = async (farmId: string, body: Record<string, unknown>) =>
  readJson<TreatmentPlan & { warning: string | null }>(
    await apiFetch(`/farms/${farmId}/treatment-plans`, { method: "POST", json: body }),
  );

export const cancelTreatmentPlan = async (farmId: string, id: string) =>
  readJson<{ ok: boolean }>(await apiFetch(`/farms/${farmId}/treatment-plans/${id}/cancel`, { method: "POST" }));

export const listReorder = async (farmId: string) =>
  readJson<ReorderRow[]>(await apiFetch(`/farms/${farmId}/inventory/reorder`));
