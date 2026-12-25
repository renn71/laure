import { apiFetch, readJson as json } from "@/lib/api";
import type { InventoryCategory, MovementType } from "@/features/inventory/types";
import type {
  InventoryContext,
  InventoryCount,
  InventoryCountDetail,
  InventorySettings,
  InventorySettingsPayload,
  InventoryTransfer,
  KardexPage,
  PendingOrder,
  TransferInput,
  TransferStatus,
  Valuation,
  Warehouse,
  WarehouseDetail,
  WarehouseInput,
} from "../types";

function wh(farmId: string, path = "") {
  return `/farms/${farmId}/warehouses${path}`;
}


function qs(params: Record<string, string | number | boolean | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

// ── Almacenes ─────────────────────────────────────────────────────────────────

export async function listWarehouses(farmId: string, onlyActive = false): Promise<Warehouse[]> {
  return json(await apiFetch(wh(farmId, onlyActive ? "?active=true" : "")));
}

export async function getWarehouse(farmId: string, id: string): Promise<WarehouseDetail> {
  return json(await apiFetch(wh(farmId, `/${id}`)));
}

export async function createWarehouse(farmId: string, body: WarehouseInput): Promise<Warehouse> {
  return json(await apiFetch(wh(farmId), { method: "POST", json: body }));
}

export async function updateWarehouse(farmId: string, id: string, body: Partial<WarehouseInput>): Promise<Warehouse> {
  return json(await apiFetch(wh(farmId, `/${id}`), { method: "PATCH", json: body }));
}

export async function deleteWarehouse(farmId: string, id: string): Promise<{ deleted: boolean; deactivated: boolean }> {
  return json(await apiFetch(wh(farmId, `/${id}`), { method: "DELETE" }));
}

export async function setDefaultWarehouse(farmId: string, id: string): Promise<Warehouse> {
  return json(await apiFetch(wh(farmId, `/${id}/default`), { method: "POST" }));
}

export async function updateWarehouseMinStock(farmId: string, id: string, itemId: string, minStock: number | null) {
  return json(await apiFetch(wh(farmId, `/${id}/stock/${itemId}`), { method: "PATCH", json: { minStock } }));
}

// ── Contexto y configuración ──────────────────────────────────────────────────

export async function getInventoryContext(farmId: string): Promise<InventoryContext> {
  return json(await apiFetch(wh(farmId, "/context")));
}

export async function getInventorySettings(farmId: string): Promise<InventorySettingsPayload> {
  return json(await apiFetch(`/farms/${farmId}/inventory-settings`));
}

export async function updateInventorySettings(farmId: string, patch: Partial<InventorySettings>): Promise<InventorySettingsPayload> {
  return json(await apiFetch(`/farms/${farmId}/inventory-settings`, { method: "PATCH", json: patch }));
}

// ── Kardex y valorización ─────────────────────────────────────────────────────

export type MovementFilters = {
  warehouseId?: string;
  itemId?: string;
  type?: MovementType;
  from?: string;
  to?: string;
};

export async function listKardex(farmId: string, f: MovementFilters & { page?: number; pageSize?: number } = {}): Promise<KardexPage> {
  return json(await apiFetch(wh(farmId, `/movements${qs(f)}`)));
}

export async function voidMovement(farmId: string, id: string, reason?: string): Promise<{ ok: true; stockChanged: boolean }> {
  return json(await apiFetch(wh(farmId, `/movements/${id}/void`), { method: "POST", json: { reason } }));
}

/** Descarga el kardex filtrado como CSV (el navegador guarda el archivo). */
export async function downloadKardexCsv(farmId: string, f: MovementFilters = {}) {
  const res = await apiFetch(wh(farmId, `/movements/export${qs(f)}`), { headers: { Accept: "text/csv" } });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    throw new Error(j.message ?? j.error ?? `HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kardex-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function getValuation(farmId: string, warehouseId?: string): Promise<Valuation> {
  return json(await apiFetch(wh(farmId, `/valuation${qs({ warehouseId })}`)));
}

// ── Transferencias ────────────────────────────────────────────────────────────

export async function listTransfers(farmId: string, f: { status?: TransferStatus; warehouseId?: string } = {}): Promise<InventoryTransfer[]> {
  return json(await apiFetch(wh(farmId, `/transfers${qs(f)}`)));
}

export async function createTransfer(farmId: string, body: TransferInput): Promise<InventoryTransfer> {
  return json(await apiFetch(wh(farmId, "/transfers"), { method: "POST", json: body }));
}

export async function receiveTransfer(farmId: string, id: string, lines: { itemId: string; quantity: number }[] = []): Promise<InventoryTransfer> {
  return json(await apiFetch(wh(farmId, `/transfers/${id}/receive`), { method: "POST", json: { lines } }));
}

export async function cancelTransfer(farmId: string, id: string): Promise<InventoryTransfer> {
  return json(await apiFetch(wh(farmId, `/transfers/${id}/cancel`), { method: "POST" }));
}

// ── Compras por recibir ───────────────────────────────────────────────────────

export async function listPendingOrders(farmId: string): Promise<PendingOrder[]> {
  return json(await apiFetch(wh(farmId, "/orders")));
}

export async function receiveOrder(
  farmId: string,
  id: string,
  body: { warehouseId?: string; lines: { id: string; quantity: number; lotNumber?: string; expiresAt?: string }[] },
): Promise<{ id: string; warehouse: { id: string; name: string } }> {
  return json(await apiFetch(wh(farmId, `/orders/${id}/receive`), { method: "POST", json: body }));
}

// ── Conteos ───────────────────────────────────────────────────────────────────

export async function listCounts(farmId: string, warehouseId?: string): Promise<InventoryCount[]> {
  return json(await apiFetch(wh(farmId, `/counts${qs({ warehouseId })}`)));
}

export async function getCount(farmId: string, id: string): Promise<InventoryCountDetail> {
  return json(await apiFetch(wh(farmId, `/counts/${id}`)));
}

export async function createCount(
  farmId: string,
  body: { warehouseId: string; category?: InventoryCategory; includeAll?: boolean; notes?: string },
): Promise<InventoryCountDetail> {
  return json(await apiFetch(wh(farmId, "/counts"), { method: "POST", json: body }));
}

export async function saveCountLines(
  farmId: string,
  id: string,
  body: { lines: { itemId: string; countedQuantity: number | null }[]; notes?: string | null },
): Promise<InventoryCountDetail> {
  return json(await apiFetch(wh(farmId, `/counts/${id}`), { method: "PATCH", json: body }));
}

export async function applyCount(farmId: string, id: string): Promise<InventoryCountDetail> {
  return json(await apiFetch(wh(farmId, `/counts/${id}/apply`), { method: "POST" }));
}

export async function cancelCount(farmId: string, id: string): Promise<InventoryCountDetail> {
  return json(await apiFetch(wh(farmId, `/counts/${id}/cancel`), { method: "POST" }));
}
