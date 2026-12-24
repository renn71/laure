import { apiFetch, readJson as json } from "@/lib/api";
import type { BatchRow, BatchStatus, BatchOrigin, BatchWeightRecord, BatchActivityLog, PendingWeaning } from "../types";

function url(farmId: string, path: string) {
  return `/farms/${farmId}/batches${path}`;
}


export type ListBatchesParams = {
  status?: BatchStatus;
  environmentId?: string;
  environmentType?: string;
  penId?: string;
  origin?: BatchOrigin;
};

export async function listPendingWeanings(farmId: string): Promise<PendingWeaning[]> {
  return json(await apiFetch(url(farmId, "/pending-weanings")));
}

export async function listBatches(farmId: string, params?: ListBatchesParams): Promise<BatchRow[]> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.environmentId) qs.set("environmentId", params.environmentId);
  if (params?.environmentType) qs.set("environmentType", params.environmentType);
  if (params?.penId) qs.set("penId", params.penId);
  if (params?.origin) qs.set("origin", params.origin);
  const q = qs.toString();
  return json(await apiFetch(url(farmId, q ? `?${q}` : "")));
}

export async function getBatch(farmId: string, id: string): Promise<BatchRow & { weightRecords: BatchWeightRecord[]; derivedBatches: { id: string; code: string; status: BatchStatus; environmentId: string }[] }> {
  return json(await apiFetch(url(farmId, `/${id}`)));
}

export async function createWeaning(
  farmId: string,
  body: {
    code: string;
    environmentId: string;
    penId?: string;
    quantity: number;
    avgWeightKg?: number;
    weaningDate?: string;
    motherAnimalId?: string;
    notes?: string;
  },
): Promise<BatchRow> {
  return json(await apiFetch(url(farmId, "/weaning"), { method: "POST", json: body }));
}

export async function createBatch(
  farmId: string,
  body: {
    code: string;
    environmentId: string;
    penId?: string;
    origin: BatchOrigin;
    initialQuantity: number;
    avgEntryWeightKg?: number;
    entryDate?: string;
    purchaseCostBob?: number;
    originFarmName?: string;
    originSenasagCode?: string;
    originDepartment?: string;
    entryGmaNumber?: string;
    notes?: string;
  },
): Promise<BatchRow> {
  return json(await apiFetch(url(farmId, ""), { method: "POST", json: body }));
}

export async function transferBatch(
  farmId: string,
  id: string,
  body: { environmentId: string; penId?: string; newCode?: string; notes?: string },
): Promise<BatchRow> {
  return json(await apiFetch(url(farmId, `/${id}/transfer`), { method: "POST", json: body }));
}

export async function closeBatch(
  farmId: string,
  id: string,
  body: { status: "TRANSFERRED" | "SOLD" | "CLOSED"; notes?: string },
): Promise<BatchRow> {
  return json(await apiFetch(url(farmId, `/${id}/close`), { method: "POST", json: body }));
}

/** Bajas por muerte: descuenta cabezas del lote y, si no queda ninguna, lo cierra. */
export async function registerBatchDeaths(
  farmId: string,
  id: string,
  body: { count: number; cause?: string; notes?: string; recordedAt?: string },
): Promise<BatchRow> {
  return json(await apiFetch(url(farmId, `/${id}/events`), { method: "POST", json: { type: "MORTALITY", ...body } }));
}

export async function addBatchWeight(
  farmId: string,
  id: string,
  body: { avgWeightKg: number; quantity: number; notes?: string; recordedAt?: string },
): Promise<BatchWeightRecord> {
  return json(await apiFetch(url(farmId, `/${id}/weights`), { method: "POST", json: body }));
}

export async function listBatchWeights(farmId: string, id: string): Promise<BatchWeightRecord[]> {
  return json(await apiFetch(url(farmId, `/${id}/weights`)));
}

export type BatchPerformance = {
  days: number;
  initialQuantity: number;
  currentQuantity: number;
  soldHeads: number;
  deaths: number;
  mortalityPct: number | null;
  avgEntryWeightKg: number | null;
  avgCurrentWeightKg: number | null;
  adgGrams: number | null;
  feedKg: number;
  kgProduced: number | null;
  feedConversion: number | null;
  /** `null` sin permiso «Ver costos». */
  totalCostBob: number | null;
  costPerKgProducedBob: number | null;
  costIncomplete: boolean;
};

export async function getBatchPerformance(farmId: string, batchId: string): Promise<BatchPerformance> {
  return json(await apiFetch(url(farmId, `/${batchId}/performance`)));
}

export async function listBatchActivity(farmId: string, batchId: string): Promise<BatchActivityLog[]> {
  return json(await apiFetch(url(farmId, `/${batchId}/activity`)));
}

export async function splitBatch(
  farmId: string,
  id: string,
  body: { quantity: number; newCode?: string; environmentId?: string; penId?: string; avgWeightKg?: number; notes?: string },
): Promise<BatchRow> {
  return json(await apiFetch(url(farmId, `/${id}/split`), { method: "POST", json: body }));
}

export async function deleteBatchWeight(farmId: string, batchId: string, wid: string): Promise<void> {
  const res = await apiFetch(url(farmId, `/${batchId}/weights/${wid}`), { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}
