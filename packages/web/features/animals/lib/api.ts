import { apiFetch } from "@/lib/api";
import type { AnimalActivityLog, AnimalRow, AnimalStatus, AnimalType, AnimalTreatment, LocationHistoryEntry, PenOption, WeightRecord } from "../types";

function animals(farmId: string, path: string) {
  return `/farms/${farmId}/animals${path}`;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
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
  },
): Promise<AnimalRow> {
  return json(await apiFetch(animals(farmId, ""), { method: "POST", json: body }));
}

export async function updateAnimal(
  farmId: string,
  id: string,
  body: { breed?: string | null; birthDate?: string | null; weight?: number | null; notes?: string | null },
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
  body: { status: "DEAD" | "SOLD" | "DISCARDED"; notes?: string },
): Promise<AnimalRow> {
  return json(await apiFetch(animals(farmId, `/${id}/status`), { method: "POST", json: body }));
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
