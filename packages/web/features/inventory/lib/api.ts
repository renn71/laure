import { apiFetch, readJson as json } from "@/lib/api";
import type { InventoryCategory, InventoryItem, InventoryMovement, MovementType } from "../types";

function inv(farmId: string, path: string) {
  return `/farms/${farmId}/inventory${path}`;
}


export async function listInventory(farmId: string, category?: InventoryCategory, warehouseId?: string, archived = false): Promise<InventoryItem[]> {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (warehouseId) params.set("warehouseId", warehouseId);
  if (archived) params.set("archived", "true");
  const qs = params.toString() ? `?${params.toString()}` : "";
  return json(await apiFetch(inv(farmId, qs)));
}

export async function createInventoryItem(
  farmId: string,
  body: {
    name: string;
    category: InventoryCategory;
    unit: string;
    minStock?: number;
    withdrawalDays?: number | null;
    notes?: string;
    specs?: Record<string, unknown>;
    initialStock?: { warehouseId: string; quantity: number; unitCostBob?: number; lotNumber?: string; expiresAt?: string }[];
  },
): Promise<InventoryItem> {
  return json(await apiFetch(inv(farmId, ""), { method: "POST", json: body }));
}

export async function updateInventoryItem(
  farmId: string,
  id: string,
  body: { name?: string; category?: InventoryCategory; unit?: string; minStock?: number | null; withdrawalDays?: number | null; notes?: string | null; specs?: Record<string, unknown>; archived?: boolean },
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
    batchId?: string;
    lotNumber?: string;
    expiresAt?: string;
    lotId?: string;
    diagnosis?: string;
    notes?: string;
    bagCount?: number;
    weightPerBag?: number;
    unitCostBob?: number;
    warehouseId?: string;
  },
): Promise<InventoryMovement> {
  return json(await apiFetch(inv(farmId, `/${itemId}/movements`), { method: "POST", json: body }));
}
