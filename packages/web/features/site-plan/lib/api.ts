import { apiFetch, readJson as json } from "@/lib/api";
import type { PenRow } from "@/features/infrastructure/types";
import type { BarnLayout, SitePlan } from "../types";


export async function getSitePlan(farmId: string): Promise<SitePlan | null> {
  const r = await json<{ plan: SitePlan | null }>(await apiFetch(`/farms/${farmId}/site-plan`));
  return r.plan;
}

export async function saveSitePlan(farmId: string, plan: SitePlan): Promise<SitePlan> {
  const r = await json<{ plan: SitePlan }>(await apiFetch(`/farms/${farmId}/site-plan`, { method: "PUT", json: plan }));
  return r.plan;
}

export async function saveBarnLayout(farmId: string, barnId: string, layout: BarnLayout | null): Promise<void> {
  await json(await apiFetch(`/farms/${farmId}/barns/${barnId}`, { method: "PATCH", json: { layout } }));
}

export async function arrangeBarnPens(
  farmId: string,
  barnId: string,
  moves: { penId: string; row: number; col: number }[],
): Promise<PenRow[]> {
  return json(await apiFetch(`/farms/${farmId}/barns/${barnId}/arrange`, { method: "POST", json: { moves } }));
}
