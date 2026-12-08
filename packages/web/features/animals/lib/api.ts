import { apiFetch, readJson as json } from "@/lib/api";
import type { AnimalActivityLog, AnimalRow, AnimalStatus, AnimalType, AnimalTreatment, LocationHistoryEntry, PenOption, WeightRecord } from "../types";

function animals(farmId: string, path: string) {
  return `/farms/${farmId}/animals${path}`;
}


export type ListAnimalsParams = {
  type?: AnimalType;
  status?: AnimalStatus;
  penId?: string;
  search?: string;
};

export async function listAnimals(farmId: string, params?: ListAnimalsParams): Promise<AnimalRow[]> {
  const qs = new URLSearchParams();
  if (params?.type) qs.set("type", params.type);
  if (params?.status) qs.set("status", params.status);
  if (params?.penId) qs.set("penId", params.penId);
  if (params?.search) qs.set("search", params.search);
  const q = qs.toString();
  return json(await apiFetch(animals(farmId, q ? `?${q}` : "")));
}

export type ImportResult = { dryRun: boolean; ok: number; errors: { line: number; earTag: string; error: string }[] };

export async function importAnimals(farmId: string, csv: string, dryRun: boolean): Promise<ImportResult> {
  return json<ImportResult>(await apiFetch(animals(farmId, "/import"), { method: "POST", json: { csv, dryRun } }));
}

export async function createAnimal(
  farmId: string,
  body: {
    earTag: string;
    type: AnimalType;
    penId?: string;
    breed?: string;
    birthDate?: string;
    weight?: number;
    notes?: string;
    origin?: "BORN" | "PURCHASED";
    entryDate?: string;
    purchaseCostBob?: number;
    originFarmName?: string;
    entryGmaNumber?: string;
  },
): Promise<AnimalRow> {
  return json(await apiFetch(animals(farmId, ""), { method: "POST", json: body }));
}

export async function updateAnimal(
  farmId: string,
  id: string,
  body: {
    breed?: string | null;
    birthDate?: string | null;
    weight?: number | null;
    notes?: string | null;
    line?: string | null;
    sireId?: string | null;
    damId?: string | null;
  },
): Promise<AnimalRow> {
  return json(await apiFetch(animals(farmId, `/${id}`), { method: "PATCH", json: body }));
}

export async function deleteAnimal(farmId: string, id: string): Promise<void> {
  const res = await apiFetch(animals(farmId, `/${id}`), { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export async function transitionStatus(
  farmId: string,
  id: string,
  body: { status: "DEAD" | "DISCARDED"; cause?: MortalityCause; notes?: string; exitDate?: string },
): Promise<AnimalRow> {
  return json(await apiFetch(animals(farmId, `/${id}/status`), { method: "POST", json: body }));
}

export type MortalityCause = "DISEASE" | "CRUSHING" | "LOW_WEIGHT" | "ACCIDENT" | "BIRTH" | "UNKNOWN" | "OTHER";
export const MORTALITY_CAUSE_LABELS: Record<MortalityCause, string> = {
  DISEASE: "Enfermedad",
  CRUSHING: "Aplastamiento",
  LOW_WEIGHT: "Bajo peso",
  ACCIDENT: "Accidente",
  BIRTH: "Complicación de parto",
  UNKNOWN: "Desconocida",
  OTHER: "Otra",
};

/** Venta de un reproductor de descarte: da de baja al animal y registra el ingreso (y la caja si se cobró). */
export async function sellAnimal(
  farmId: string,
  id: string,
  body: { soldAt: string; amountBob: number; weightKg?: number; customerId?: string; paid: boolean; notes?: string },
): Promise<AnimalRow> {
  return json(await apiFetch(animals(farmId, `/${id}/sell`), { method: "POST", json: body }));
}

export async function moveAnimal(
  farmId: string,
  id: string,
  body: { penId: string | null; notes?: string },
): Promise<AnimalRow> {
  return json(await apiFetch(animals(farmId, `/${id}/move`), { method: "POST", json: body }));
}

export async function listLocationHistory(farmId: string, id: string): Promise<LocationHistoryEntry[]> {
  return json(await apiFetch(animals(farmId, `/${id}/location-history`)));
}

export async function listPens(farmId: string): Promise<PenOption[]> {
  return json(await apiFetch(`/farms/${farmId}/pens`));
}

export async function listWeights(farmId: string, animalId: string): Promise<WeightRecord[]> {
  return json(await apiFetch(animals(farmId, `/${animalId}/weights`)));
}

export async function addWeight(
  farmId: string,
  animalId: string,
  body: { weight: number; notes?: string },
): Promise<WeightRecord> {
  return json(await apiFetch(animals(farmId, `/${animalId}/weights`), { method: "POST", json: body }));
}

export async function deleteWeight(farmId: string, animalId: string, wid: string): Promise<void> {
  const res = await apiFetch(animals(farmId, `/${animalId}/weights/${wid}`), { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export async function listAnimalTreatments(farmId: string, animalId: string): Promise<AnimalTreatment[]> {
  return json(await apiFetch(animals(farmId, `/${animalId}/treatments`)));
}

export async function listAnimalActivity(farmId: string, animalId: string): Promise<AnimalActivityLog[]> {
  return json(await apiFetch(animals(farmId, `/${animalId}/activity`)));
}
