import { apiFetch } from "@/lib/api";
import type { AlertRow, ObservationRow, ObservationType } from "../types";

function obs(farmId: string, path = "") { return `/farms/${farmId}/observations${path}`; }
function alrt(farmId: string, path = "") { return `/farms/${farmId}/alerts${path}`; }

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export type ListObservationsParams = {
  penId?: string;
  animalId?: string;
  type?: ObservationType;
  date?: string;
};

export async function listObservations(farmId: string, params?: ListObservationsParams): Promise<ObservationRow[]> {
  const qs = new URLSearchParams();
  if (params?.penId) qs.set("penId", params.penId);
  if (params?.animalId) qs.set("animalId", params.animalId);
  if (params?.type) qs.set("type", params.type);
  if (params?.date) qs.set("date", params.date);
  const q = qs.toString();
  return json(await apiFetch(obs(farmId, q ? `?${q}` : "")));
}

export async function createObservation(
  farmId: string,
  body: { penId?: string; animalId?: string; type: ObservationType; notes?: string; recordedAt?: string },
): Promise<ObservationRow> {
  return json(await apiFetch(obs(farmId), { method: "POST", json: body }));
}

export async function deleteObservation(farmId: string, id: string): Promise<void> {
  const res = await apiFetch(obs(farmId, `/${id}`), { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export async function listAlerts(farmId: string, isRead?: boolean): Promise<AlertRow[]> {
  const qs = isRead !== undefined ? `?isRead=${isRead}` : "";
  return json(await apiFetch(alrt(farmId, qs)));
}

export async function markAlertRead(farmId: string, id: string): Promise<AlertRow> {
  return json(await apiFetch(alrt(farmId, `/${id}/read`), { method: "PATCH" }));
}
