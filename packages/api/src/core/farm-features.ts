import { prisma, Prisma } from "@greeet/database";
import { AppError } from "./errors.js";
import { invalidateAccess } from "./access.js";
import { MODULES, effectiveModules } from "./modules.js";
import { FEATURES, activeModules, featureState, resolveFeatureSettings, type FeatureSettings } from "./features.js";

const CACHE_MS = 15_000;
const cache = new Map<string, { at: number; modules: string[]; state: Record<string, boolean> }>();

async function loadFarm(farmId: string) {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { enabledModules: true, featureSettings: true } });
  if (!farm) throw new AppError(404, "Granja no encontrada", "FARM_NOT_FOUND");
  return farm;
}

async function load(farmId: string) {
  const hit = cache.get(farmId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;
  const farm = await loadFarm(farmId);
  const settings = resolveFeatureSettings(farm.featureSettings);
  const modules = activeModules(farm.enabledModules, settings);
  const entry = { at: Date.now(), modules, state: featureState(modules, settings) };
  cache.set(farmId, entry);
  return entry;
}

/** Módulos y funciones en uso en la granja (para servicios y tareas automáticas). */
export async function getFarmFeatures(farmId: string) {
  return load(farmId);
}

export async function featureOn(farmId: string, key: string): Promise<boolean> {
  return (await load(farmId)).state[key] === true;
}

/** Lo que muestra la pantalla de Funciones: los módulos contratados y sus funciones. */
export async function getFeaturePanel(farmId: string) {
  const farm = await loadFarm(farmId);
  const settings = resolveFeatureSettings(farm.featureSettings);
  const contracted = effectiveModules(farm.enabledModules);
  return {
    modules: MODULES.filter((m) => contracted.includes(m.key)).map((m) => ({
      key: m.key,
      label: m.label,
      description: m.description,
      core: !!m.core,
      dependsOn: m.dependsOn ?? [],
      on: !settings.offModules.includes(m.key),
    })),
    features: FEATURES.filter((f) => f.module === "general" || contracted.includes(f.module)).map((f) => ({
      key: f.key,
      module: f.module,
      label: f.label,
      description: f.description,
      requires: f.requires ?? null,
      basic: !!f.basic,
      on: !settings.off.includes(f.key),
    })),
  };
}

export async function updateFarmFeatures(farmId: string, patch: FeatureSettings) {
  const farm = await loadFarm(farmId);
  const before = resolveFeatureSettings(farm.featureSettings);
  const next = resolveFeatureSettings(patch);

  // Pasar a un solo almacén dejaría escondido lo que haya en los demás.
  if (next.off.includes("multiWarehouse") && !before.off.includes("multiWarehouse")) {
    const used = await prisma.warehouseStock.groupBy({ by: ["warehouseId"], where: { warehouse: { farmId }, quantity: { gt: 0 } } });
    if (used.length > 1) {
      throw new AppError(409, `Hay existencias en ${used.length} almacenes: pásalas a uno solo antes de apagar "Varios almacenes"`, "STOCK_IN_SEVERAL_WAREHOUSES");
    }
  }

  await prisma.farm.update({ where: { id: farmId }, data: { featureSettings: next as unknown as Prisma.InputJsonValue } });
  cache.delete(farmId);
  invalidateAccess(farmId);
  return getFeaturePanel(farmId);
}

/** Para cuando cambian los módulos contratados. */
export function invalidateFarmFeatures(farmId: string): void {
  cache.delete(farmId);
}
