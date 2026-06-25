import { apiFetch } from "@/lib/api";
import type { FoodBag, FoodBagStatus, FoodConsumption, StockProjectionEntry } from "../types";

function food(farmId: string, path: string) {
  return `/farms/${farmId}/food${path}`;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function listBags(farmId: string, status?: FoodBagStatus, itemId?: string): Promise<FoodBag[]> {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (itemId) params.set("itemId", itemId);
  const qs = params.toString() ? `?${params.toString()}` : "";
  return json(await apiFetch(food(farmId, `/bags${qs}`)));
}

export async function getBag(farmId: string, bagId: string): Promise<FoodBag> {
  return json(await apiFetch(food(farmId, `/bags/${bagId}`)));
}

export async function updateBag(farmId: string, bagId: string, body: { status: FoodBagStatus; notes?: string }): Promise<FoodBag> {
  return json(await apiFetch(food(farmId, `/bags/${bagId}`), { method: "PATCH", json: body }));
}

export async function addConsumption(
  farmId: string,
  bagId: string,
  body: { quantityKg: number; penId?: string; notes?: string },
): Promise<FoodConsumption> {
  return json(await apiFetch(food(farmId, `/bags/${bagId}/consumptions`), { method: "POST", json: body }));
}

export async function listConsumptions(farmId: string, bagId?: string, penId?: string): Promise<FoodConsumption[]> {
  const params = new URLSearchParams();
  if (bagId) params.set("bagId", bagId);
  if (penId) params.set("penId", penId);
  const qs = params.toString() ? `?${params.toString()}` : "";
  return json(await apiFetch(food(farmId, `/consumptions${qs}`)));
}

export async function getStockProjection(farmId: string): Promise<StockProjectionEntry[]> {
  return json(await apiFetch(food(farmId, "/projection")));
}
