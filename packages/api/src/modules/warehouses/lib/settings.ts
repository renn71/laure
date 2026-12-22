import { z } from "zod";

/**
 * Configuración de inventario/almacenes de una granja. Se guarda en `Farm.inventorySettings` (solo las claves
 * que difieren del valor por defecto) y el superadmin puede bloquear claves en `Farm.inventorySettingsLocks`.
 * Este archivo es puro (sin base de datos) para poder probarlo aislado.
 */

export const FOOD_STOCK_MODES = ["BAGS_ONLY", "DEDUCT_ON_CONSUMPTION"] as const;
export const MOBILE_WAREHOUSE_MODES = ["DEFAULT", "ASSIGNED", "CHOOSE"] as const;
export const TRANSFER_MODES = ["INSTANT", "WITH_RECEIPT"] as const;
export const VALUATION_METHODS = ["AVERAGE", "LAST_COST"] as const;

export const inventorySettingsSchema = z.object({
  /** BAGS_ONLY: el alimento se controla por bolsas. DEDUCT_ON_CONSUMPTION: el consumo descuenta stock del insumo. */
  foodStockMode: z.enum(FOOD_STOCK_MODES),
  /** De qué almacén descuenta la app móvil: el principal, el asignado al usuario, o lo elige el usuario. */
  mobileWarehouseMode: z.enum(MOBILE_WAREHOUSE_MODES),
  /** Si es true, quien no es administrador solo mueve stock de los almacenes que tiene asignados. */
  restrictToAssignedWarehouses: z.boolean(),
  /** INSTANT: la transferencia llega al momento. WITH_RECEIPT: queda en tránsito hasta que el destino la recibe. */
  transferMode: z.enum(TRANSFER_MODES),
  /** Permitir que un almacén quede con stock negativo (si no, se rechaza la salida). */
  allowNegativeStock: z.boolean(),
  /** Costo con el que se valoriza el inventario. */
  valuationMethod: z.enum(VALUATION_METHODS),
  /** Mostrar el valor del inventario en Bs en las pantallas de almacén. */
  showValuation: z.boolean(),
});

export type InventorySettings = z.infer<typeof inventorySettingsSchema>;
export type InventorySettingKey = keyof InventorySettings;

export const DEFAULT_INVENTORY_SETTINGS: InventorySettings = {
  foodStockMode: "DEDUCT_ON_CONSUMPTION",
  mobileWarehouseMode: "DEFAULT",
  restrictToAssignedWarehouses: false,
  transferMode: "INSTANT",
  allowNegativeStock: false,
  valuationMethod: "AVERAGE",
  showValuation: true,
};

export const INVENTORY_SETTING_KEYS = Object.keys(DEFAULT_INVENTORY_SETTINGS) as InventorySettingKey[];

export const partialInventorySettingsSchema = inventorySettingsSchema.partial().strict();

/** Valores efectivos: lo guardado (validando clave por clave) sobre los valores por defecto. */
export function resolveSettings(stored: unknown): InventorySettings {
  const out: InventorySettings = { ...DEFAULT_INVENTORY_SETTINGS };
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return out;
  const shape = inventorySettingsSchema.shape;
  for (const key of INVENTORY_SETTING_KEYS) {
    const raw = (stored as Record<string, unknown>)[key];
    const parsed = shape[key].safeParse(raw);
    if (parsed.success) (out as Record<string, unknown>)[key] = parsed.data;
  }
  return out;
}

export function resolveLocks(stored: unknown): InventorySettingKey[] {
  if (!Array.isArray(stored)) return [];
  return stored.filter((k): k is InventorySettingKey => typeof k === "string" && (INVENTORY_SETTING_KEYS as string[]).includes(k));
}

/** Lo que se guarda en BD: solo las claves que difieren del valor por defecto. */
export function compactSettings(settings: InventorySettings): Partial<InventorySettings> {
  const out: Partial<InventorySettings> = {};
  for (const key of INVENTORY_SETTING_KEYS) {
    if (settings[key] !== DEFAULT_INVENTORY_SETTINGS[key]) (out as Record<string, unknown>)[key] = settings[key];
  }
  return out;
}

/**
 * Aplica un cambio pedido por la granja. Las claves bloqueadas no se pueden tocar: devuelve cuáles se intentaron
 * cambiar para que la API responda con error en lugar de ignorarlas en silencio.
 */
export function applyTenantPatch(
  current: InventorySettings,
  patch: Partial<InventorySettings>,
  locks: InventorySettingKey[],
): { next: InventorySettings; blocked: InventorySettingKey[] } {
  const blocked = (Object.keys(patch) as InventorySettingKey[]).filter(
    (k) => locks.includes(k) && patch[k] !== current[k],
  );
  if (blocked.length > 0) return { next: current, blocked };
  return { next: { ...current, ...patch }, blocked: [] };
}
