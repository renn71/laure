import { prisma, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import {
  applyTenantPatch,
  compactSettings,
  resolveLocks,
  resolveSettings,
  type InventorySettingKey,
  type InventorySettings,
} from "../lib/settings.js";

const CACHE_MS = 15_000;
const cache = new Map<string, { at: number; settings: InventorySettings; locks: InventorySettingKey[] }>();

export function invalidateInventorySettings(farmId: string) {
  cache.delete(farmId);
}

async function load(farmId: string) {
  const hit = cache.get(farmId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;
  const farm = await prisma.farm.findUnique({
    where: { id: farmId },
    select: { inventorySettings: true, inventorySettingsLocks: true },
  });
  if (!farm) throw new AppError(404, "Granja no encontrada", "FARM_NOT_FOUND");
  const entry = { at: Date.now(), settings: resolveSettings(farm.inventorySettings), locks: resolveLocks(farm.inventorySettingsLocks) };
  cache.set(farmId, entry);
  return entry;
}

export async function getInventorySettings(farmId: string): Promise<InventorySettings> {
  return (await load(farmId)).settings;
}

export async function getInventorySettingsWithLocks(farmId: string) {
  const { settings, locks } = await load(farmId);
  return { settings, locks };
}

/** Cambio hecho por la granja: rechaza las claves bloqueadas por el superadmin. */
export async function updateInventorySettingsAsTenant(farmId: string, patch: Partial<InventorySettings>) {
  const { settings, locks } = await load(farmId);
  const { next, blocked } = applyTenantPatch(settings, patch, locks);
  if (blocked.length > 0) {
    throw new AppError(403, `Estas opciones las fija la plataforma: ${blocked.join(", ")}`, "SETTING_LOCKED");
  }
  await prisma.farm.update({ where: { id: farmId }, data: { inventorySettings: compactSettings(next) as Prisma.InputJsonValue } });
  invalidateInventorySettings(farmId);
  return { settings: next, locks };
}

/** Cambio hecho por el superadmin: puede tocar cualquier clave y definir cuáles quedan bloqueadas. */
export async function updateInventorySettingsAsAdmin(
  farmId: string,
  body: { settings?: Partial<InventorySettings>; locks?: InventorySettingKey[] },
) {
  const { settings, locks } = await load(farmId);
  const next = { ...settings, ...(body.settings ?? {}) };
  const nextLocks = body.locks ? [...new Set(body.locks)] : locks;
  await prisma.farm.update({
    where: { id: farmId },
    data: {
      inventorySettings: compactSettings(next) as Prisma.InputJsonValue,
      inventorySettingsLocks: nextLocks.length > 0 ? (nextLocks as Prisma.InputJsonValue) : Prisma.DbNull,
    },
  });
  invalidateInventorySettings(farmId);
  return { settings: next, locks: nextLocks };
}
