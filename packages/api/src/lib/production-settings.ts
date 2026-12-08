import { z } from "zod";
import { prisma } from "@greeet/database";

/**
 * Parámetros productivos y metas de una granja. `Farm.productionSettings` guarda solo lo que difiere
 * de estos valores, así un cambio del estándar llega a las granjas que no lo tocaron.
 *
 * Las metas salen del promedio de granjas bolivianas del informe Agriness 2025 (41 granjas, 22.703 madres):
 * son una referencia inicial, cada granja pone las suyas.
 */
export const PRODUCTION_DEFAULTS = {
  gestationDays: 114,
  /** Edad de lactancia desde la cual se crea la tarea de destete. */
  weaningTaskDays: 21,
  /** Edad de lactancia desde la cual se alerta destete urgente. */
  weaningUrgentDays: 28,
  idleMotherDays: 7,
  weighEveryDays: 14,
  saleWeightKg: 100,
  /** Estancia máxima por sección, en días. */
  maxStayDays: { NURSERY: 35, REARING: 60, GROWING: 45, FINISHING: 90 },
  targets: {
    weanedPerMotherPerYear: 27.5,
    farrowingRatePct: 84,
    preWeaningMortalityPct: 8.6,
    nonProductiveDays: 16,
    farrowingIntervalDays: 155,
  },
};

export type ProductionSettings = typeof PRODUCTION_DEFAULTS;

const days = (min: number, max: number) => z.number().int().min(min).max(max);

export const productionSettingsSchema = z
  .object({
    gestationDays: days(105, 125),
    weaningTaskDays: days(10, 60),
    weaningUrgentDays: days(14, 70),
    idleMotherDays: days(1, 60),
    weighEveryDays: days(1, 90),
    saleWeightKg: z.number().min(20).max(250),
    maxStayDays: z.object({ NURSERY: days(7, 200), REARING: days(7, 200), GROWING: days(7, 200), FINISHING: days(7, 250) }).partial(),
    targets: z
      .object({
        weanedPerMotherPerYear: z.number().min(1).max(50),
        farrowingRatePct: z.number().min(1).max(100),
        preWeaningMortalityPct: z.number().min(0).max(100),
        nonProductiveDays: z.number().min(0).max(365),
        farrowingIntervalDays: z.number().min(120).max(365),
      })
      .partial(),
  })
  .partial()
  .strict();

export type ProductionOverrides = z.infer<typeof productionSettingsSchema>;

export function mergeProductionSettings(stored: unknown): ProductionSettings {
  const parsed = productionSettingsSchema.safeParse(stored ?? {});
  const o: ProductionOverrides = parsed.success ? parsed.data : {};
  return {
    ...PRODUCTION_DEFAULTS,
    ...o,
    maxStayDays: { ...PRODUCTION_DEFAULTS.maxStayDays, ...o.maxStayDays },
    targets: { ...PRODUCTION_DEFAULTS.targets, ...o.targets },
  };
}

export async function getProductionSettings(farmId: string): Promise<ProductionSettings> {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { productionSettings: true } });
  return mergeProductionSettings(farm?.productionSettings);
}
