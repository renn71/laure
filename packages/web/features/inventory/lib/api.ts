import { apiFetch } from "@/lib/api";
import type { InventoryCategory, InventoryItem, InventoryMovement, MovementType } from "../types";

function inv(farmId: string, path: string) {
  return `/farms/${farmId}/inventory${path}`;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function listInventory(farmId: string, category?: InventoryCategory): Promise<InventoryItem[]> {
  const qs = category ? `?category=${category}` : "";
  return json(await apiFetch(inv(farmId, qs)));
}

export async function createInventoryItem(
  farmId: string,
  body: { name: string; category: InventoryCategory; unit: string; minStock?: number; notes?: string },
): Promise<InventoryItem> {
  return json(await apiFetch(inv(farmId, ""), { method: "POST", json: body }));
}

export async function updateInventoryItem(
  farmId: string,
  id: string,
  body: { name?: string; category?: InventoryCategory; unit?: string; minStock?: number | null; notes?: string | null },
): Promise<InventoryItem> {
  return json(await apiFetch(inv(farmId, `/${id}`), { method: "PATCH", json: body }));
}

export async function deleteInventoryItem(farmId: string, id: string): Promise<void> {
  const res = await apiFetch(inv(farmId, `/${id}`), { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export async function listMovements(farmId: string, itemId: string): Promise<InventoryMovement[]> {
  return json(await apiFetch(inv(farmId, `/${itemId}/movements`)));
}

export async function addMovement(
  farmId: string,
  itemId: string,
  body: {
    type: MovementType;
    quantity: number;
    animalId?: string;
    diagnosis?: string;
    notes?: string;
    bagCount?: number;
    weightPerBag?: number;
  },
): Promise<InventoryMovement> {
  return json(await apiFetch(inv(farmId, `/${itemId}/movements`), { method: "POST", json: body }));
}
