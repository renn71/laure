import { apiFetch } from "@/lib/api";
import type { BarnDetail, BarnSummary, EnvironmentSummary, EnvironmentType, PenRow, PenStatus } from "../types";

function infra(farmId: string, path: string) {
  return `/farms/${farmId}${path}`;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ── Environments ──────────────────────────────────────────────────────────────

export async function listEnvironments(farmId: string): Promise<EnvironmentSummary[]> {
  return json(await apiFetch(infra(farmId, "/environments")));
}

export async function createEnvironment(
  farmId: string,
  body: { code?: string; name?: string; type: EnvironmentType; notes?: string },
): Promise<EnvironmentSummary> {
  return json(await apiFetch(infra(farmId, "/environments"), { method: "POST", json: body }));
}

export async function updateEnvironment(
  farmId: string,
  id: string,
  body: { code?: string; name?: string; type?: EnvironmentType; notes?: string },
): Promise<EnvironmentSummary> {
  return json(await apiFetch(infra(farmId, `/environments/${id}`), { method: "PATCH", json: body }));
}

export async function deleteEnvironment(farmId: string, id: string): Promise<void> {
  const res = await apiFetch(infra(farmId, `/environments/${id}`), { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

// ── Barns ─────────────────────────────────────────────────────────────────────

export async function listBarns(farmId: string, environmentId?: string): Promise<BarnSummary[]> {
  const qs = environmentId ? `?environmentId=${environmentId}` : "";
  return json(await apiFetch(infra(farmId, `/barns${qs}`)));
}

export async function getBarn(farmId: string, id: string): Promise<BarnDetail> {
  return json(await apiFetch(infra(farmId, `/barns/${id}`)));
}

export async function createBarn(
  farmId: string,
  body: { code?: string; name?: string; environmentId: string; rows: number; cols: number; notes?: string },
): Promise<BarnDetail> {
  return json(await apiFetch(infra(farmId, "/barns"), { method: "POST", json: body }));
}

export async function updateBarn(
  farmId: string,
  id: string,
  body: { code?: string; name?: string; notes?: string },
): Promise<BarnSummary> {
  return json(await apiFetch(infra(farmId, `/barns/${id}`), { method: "PATCH", json: body }));
}

export async function deleteBarn(farmId: string, id: string): Promise<void> {
  const res = await apiFetch(infra(farmId, `/barns/${id}`), { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

// ── Pens ──────────────────────────────────────────────────────────────────────

export async function listPens(farmId: string, params?: { barnId?: string; environmentId?: string }): Promise<PenRow[]> {
  const qs = new URLSearchParams();
  if (params?.barnId) qs.set("barnId", params.barnId);
  if (params?.environmentId) qs.set("environmentId", params.environmentId);
  const q = qs.toString();
  return json(await apiFetch(infra(farmId, `/pens${q ? `?${q}` : ""}`)));
}

export async function updatePen(
  farmId: string,
  id: string,
  body: { status?: PenStatus; notes?: string | null },
): Promise<PenRow> {
  return json(await apiFetch(infra(farmId, `/pens/${id}`), { method: "PATCH", json: body }));
}
