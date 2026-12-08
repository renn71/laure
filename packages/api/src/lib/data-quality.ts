import { getFarmAccess } from "../core/access.js";
import { prisma } from "@greeet/database";
import { AppError } from "../core/errors.js";

/**
 * Validaciones de calidad de datos: rechazan valores imposibles y registros demasiado antiguos,
 * para que los indicadores (productividad, costos, comparativo) no se arruinen por un error de tipeo.
 */

const DAY_MS = 86_400_000;

/** Rangos plausibles en producción porcina. Fuera de ellos el valor casi seguro es un error de captura. */
export const LIMITS = {
  bornAlive: { min: 0, max: 30 },
  bornDead: { min: 0, max: 20 },
  bornMummified: { min: 0, max: 15 },
  fostered: { min: 0, max: 20 },
  preWeaningDeaths: { min: 0, max: 30 },
  weanedCount: { min: 0, max: 30 },
  birthWeightKg: { min: 0.4, max: 3 },
  weaningWeightKg: { min: 2, max: 20 },
  batchAvgWeightKg: { min: 0.5, max: 220 },
  animalWeightKg: { min: 0.3, max: 500 },
  batchQuantity: { min: 1, max: 20_000 },
  /** Días entre servicio y parto: la gestación porcina dura ~114 días. */
  gestationDays: { min: 100, max: 130 },
  lactationDays: { min: 0, max: 60 },
} as const;

type Range = { min: number; max: number };

export function assertInRange(label: string, value: number | null | undefined, range: Range, code = "VALUE_OUT_OF_RANGE"): void {
  if (value == null) return;
  if (value < range.min || value > range.max) {
    throw new AppError(
      400,
      `${label} fuera de lo posible (${value}); el rango esperado es ${range.min}–${range.max}`,
      code,
    );
  }
}

/** No se aceptan eventos con fecha futura (se tolera un día por diferencias de zona horaria). */
export function assertNotFuture(label: string, date: Date | string | null | undefined): void {
  if (!date) return;
  const t = new Date(date).getTime();
  if (Number.isNaN(t)) throw new AppError(400, `${label}: fecha inválida`, "INVALID_DATE");
  if (t > Date.now() + DAY_MS) throw new AppError(400, `${label}: la fecha no puede estar en el futuro`, "DATE_IN_FUTURE");
}

export function assertDaysBetween(label: string, from: Date | null | undefined, to: Date | null | undefined, range: Range): void {
  if (!from || !to) return;
  const days = (to.getTime() - from.getTime()) / DAY_MS;
  if (days < range.min || days > range.max) {
    throw new AppError(
      400,
      `${label}: ${Math.round(days)} días entre las fechas; lo normal es ${range.min}–${range.max}`,
      "DATES_IMPLAUSIBLE",
    );
  }
}

/**
 * Bloqueo de registros con fecha pasada: pasado el límite de la granja (30 días por defecto),
 * solo un administrador puede registrar o corregir el evento.
 */
export async function assertRetroactiveAllowed(farmId: string, date: Date | string | null | undefined, actorUserId?: string): Promise<void> {
  if (!date) return;
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { retroactiveLimitDays: true } });
  const limit = farm?.retroactiveLimitDays ?? 30;
  const ageDays = (Date.now() - new Date(date).getTime()) / DAY_MS;
  if (ageDays <= limit) return;

  if (actorUserId) {
    const access = await getFarmAccess(actorUserId, farmId);
    if (access?.isAdmin) return;
  }
  throw new AppError(
    403,
    `No se pueden registrar eventos de hace más de ${limit} días; pide a un administrador que lo cargue`,
    "RETROACTIVE_LOCKED",
  );
}
