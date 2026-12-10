import { prisma, AnimalType, CycleStatus, EnvironmentType, type ReproductiveCycle } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { getProductionSettings } from "../../../lib/production-settings.js";
import { moveAnimal } from "../../animals/services/animals.service.js";
import { LIMITS, assertDaysBetween, assertInRange, assertNotFuture, assertRetroactiveAllowed } from "../../../lib/data-quality.js";
import type { z } from "zod";
import { logActivity } from "../../../lib/activity-logger.js";
import type { createCycleSchema, fosterSchema, pigletDeathSchema, patchCycleSchema, addServiceSchema, pregnancyCheckSchema } from "../schemas/reproductive-cycles.schema.js";
import { notifyHealthEvent } from "../../../lib/notify.js";

const cycleInclude = {
  mother: { select: { id: true, earTag: true } },
  boar:   { select: { id: true, earTag: true } },
  serviceGroup: { select: { id: true, code: true } },
  services: {
    select: { id: true, serviceDate: true, serviceType: true, doseCode: true, technician: true, notes: true, boar: { select: { id: true, earTag: true } } },
    orderBy: { serviceDate: "asc" as const },
  },
  fosterOut: {
    select: { id: true, count: true, transferredAt: true, toCycle: { select: { cycleNumber: true, mother: { select: { id: true, earTag: true } } } } },
    orderBy: { transferredAt: "asc" as const },
  },
  fosterIn: {
    select: { id: true, count: true, transferredAt: true, fromCycle: { select: { cycleNumber: true, mother: { select: { id: true, earTag: true } } } } },
    orderBy: { transferredAt: "asc" as const },
  },
} as const;

async function assertMotherBelongsToFarm(farmId: string, animalId: string) {
  const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
  if (!animal) throw new AppError(404, "Animal not found in this farm");
  if (animal.type !== AnimalType.MOTHER) throw new AppError(400, "Animal is not a mother");
  return animal;
}

export async function getActiveCycle(farmId: string, motherAnimalId: string) {
  return prisma.reproductiveCycle.findFirst({
    where: {
      farmId,
      motherAnimalId,
      status: { notIn: [CycleStatus.WEANED, CycleStatus.FAILED] },
    },
    orderBy: { cycleNumber: "desc" },
  });
}

export async function listCycles(farmId: string, motherAnimalId: string) {
  await assertMotherBelongsToFarm(farmId, motherAnimalId);
  return prisma.reproductiveCycle.findMany({
    where: { farmId, motherAnimalId },
    include: cycleInclude,
    orderBy: { cycleNumber: "desc" },
  });
}

export async function getActiveCycleForRoute(farmId: string, motherAnimalId: string) {
  await assertMotherBelongsToFarm(farmId, motherAnimalId);
  const cycle = await getActiveCycle(farmId, motherAnimalId);
  return cycle ?? null;
}

export async function createCycle(
  farmId: string,
  motherAnimalId: string,
  data: z.infer<typeof createCycleSchema>,
) {
  const mother = await assertMotherBelongsToFarm(farmId, motherAnimalId);
  if (mother.status !== "ALIVE") throw new AppError(409, "La madre no está activa", "ANIMAL_NOT_ALIVE");

  const existingActive = await getActiveCycle(farmId, motherAnimalId);
  if (existingActive) throw new AppError(409, "La madre ya tiene un ciclo activo", "ACTIVE_CYCLE_EXISTS");

  const last = await prisma.reproductiveCycle.findFirst({
    where: { farmId, motherAnimalId },
    orderBy: { cycleNumber: "desc" },
    select: { cycleNumber: true },
  });

  return prisma.reproductiveCycle.create({
    data: {
      farmId,
      motherAnimalId,
      cycleNumber: (last?.cycleNumber ?? 0) + 1,
      ...data,
    },
    include: cycleInclude,
  });
}

const SERVICE_STATUSES: CycleStatus[] = [CycleStatus.OPEN, CycleStatus.GESTATING];
const FARROW_STATUSES: CycleStatus[] = [CycleStatus.GESTATING, CycleStatus.LACTATING];

/** Reglas de transición: cada hito solo se registra en la etapa que le corresponde. */
function assertValidCyclePatch(
  cycle: ReproductiveCycle,
  data: z.infer<typeof patchCycleSchema>,
) {
  const bad = (msg: string, code: string): never => {
    throw new AppError(400, msg, code);
  };

  if (data.status && data.status !== CycleStatus.FAILED) {
    bad("Cycle status advances automatically; only FAILED can be set manually", "INVALID_CYCLE_STATUS");
  }
  if (data.status === CycleStatus.FAILED && !SERVICE_STATUSES.includes(cycle.status)) {
    bad("Only an open or gestating cycle can be marked as failed", "INVALID_CYCLE_TRANSITION");
  }
  // Una pérdida siempre lleva su causa: sin ella los días vacía y el % de parición no son confiables.
  if (data.status === CycleStatus.FAILED && !data.failureType) {
    bad("failureType is required when marking a cycle as failed", "FAILURE_TYPE_REQUIRED");
  }
  if ((data.failureType || data.failureDate) && data.status !== CycleStatus.FAILED) {
    bad("failureType/failureDate only apply when marking the cycle as failed", "INVALID_FAILURE_FIELDS");
  }

  // Valores imposibles = error de captura.
  assertInRange("Nacidos vivos", data.bornAlive, LIMITS.bornAlive);
  assertInRange("Nacidos muertos", data.bornDead, LIMITS.bornDead);
  assertInRange("Momificados", data.bornMummified, LIMITS.bornMummified);
  assertInRange("Lechones adoptados", data.fosteredIn, LIMITS.fostered);
  assertInRange("Lechones cedidos", data.fosteredOut, LIMITS.fostered);
  assertInRange("Muertos en lactancia", data.preWeaningDeaths, LIMITS.preWeaningDeaths);
  assertInRange("Destetados", data.weanedCount, LIMITS.weanedCount);
  assertInRange("Peso al nacer (kg)", data.avgBirthWeightKg, LIMITS.birthWeightKg);
  assertInRange("Peso al destete (kg)", data.avgWeaningWeightKg, LIMITS.weaningWeightKg);
  assertNotFuture("Servicio", data.serviceDate);
  assertNotFuture("Parto", data.actualFarrowDate);
  assertNotFuture("Destete", data.weaningDate);
  assertNotFuture("Pérdida", data.failureDate);
  {
    const service = data.serviceDate ? new Date(data.serviceDate) : cycle.serviceDate;
    const farrow = data.actualFarrowDate ? new Date(data.actualFarrowDate) : cycle.actualFarrowDate;
    const wean = data.weaningDate ? new Date(data.weaningDate) : cycle.weaningDate;
    if (data.actualFarrowDate || data.serviceDate) assertDaysBetween("Servicio → parto", service, farrow, LIMITS.gestationDays);
    if (data.weaningDate || data.actualFarrowDate) assertDaysBetween("Parto → destete", farrow, wean, LIMITS.lactationDays);
  }

  const touchesService = data.serviceDate !== undefined || data.serviceType !== undefined || data.boarAnimalId !== undefined;
  const touchesFarrow = data.actualFarrowDate !== undefined || data.bornAlive !== undefined
    || data.bornDead !== undefined || data.avgBirthWeightKg !== undefined;
  const touchesWeaning = data.weaningDate !== undefined || data.weanedCount !== undefined
    || data.avgWeaningWeightKg !== undefined;

  if (touchesService && !SERVICE_STATUSES.includes(cycle.status)) {
    bad("Service can only be recorded while the cycle is open or gestating", "INVALID_CYCLE_TRANSITION");
  }
  if (touchesFarrow && !FARROW_STATUSES.includes(cycle.status)) {
    bad("Farrowing can only be recorded after service (gestating or lactating cycle)", "INVALID_CYCLE_TRANSITION");
  }
  if (touchesWeaning && cycle.status !== CycleStatus.LACTATING) {
    bad("Weaning can only be recorded while the cycle is lactating", "INVALID_CYCLE_TRANSITION");
  }

  if (data.actualFarrowDate && cycle.status === CycleStatus.GESTATING && data.bornAlive == null) {
    bad("bornAlive is required when recording farrowing", "BORN_ALIVE_REQUIRED");
  }
  const service = data.serviceDate ? new Date(data.serviceDate) : cycle.serviceDate;
  if (data.actualFarrowDate && service && new Date(data.actualFarrowDate) < service) {
    bad("Farrow date cannot be before the service date", "INVALID_DATE_ORDER");
  }
  if (data.weaningDate) {
    const weaned = data.weanedCount ?? cycle.weanedCount;
    if (weaned == null || weaned <= 0) {
      bad("weanedCount is required when recording weaning", "WEANED_COUNT_REQUIRED");
    }
    const farrow = data.actualFarrowDate ? new Date(data.actualFarrowDate) : cycle.actualFarrowDate;
    if (farrow && new Date(data.weaningDate) < farrow) {
      bad("Weaning date cannot be before the farrow date", "INVALID_DATE_ORDER");
    }

    // Trazabilidad de camada: destetados ≤ nacidos vivos + adoptados − cedidos − muertos en lactancia.
    const bornAlive = data.bornAlive ?? cycle.bornAlive;
    if (bornAlive != null) {
      const fosteredIn = data.fosteredIn ?? cycle.fosteredIn ?? 0;
      const fosteredOut = data.fosteredOut ?? cycle.fosteredOut ?? 0;
      const deaths = data.preWeaningDeaths ?? cycle.preWeaningDeaths ?? 0;
      const available = bornAlive + fosteredIn - fosteredOut - deaths;
      if (weaned! > available) {
        bad(
          `Weaned count (${weaned}) exceeds piglets available (${available}): born alive + fostered in − fostered out − pre-weaning deaths`,
          "WEANED_EXCEEDS_AVAILABLE",
        );
      }
    }
  }
}

export async function patchCycle(
  farmId: string,
  motherAnimalId: string,
  cycleId: string,
  data: z.infer<typeof patchCycleSchema>,
  actorUserId?: string,
  serviceExtra?: { doseCode?: string | null; technician?: string | null; notes?: string | null },
) {
  await assertMotherBelongsToFarm(farmId, motherAnimalId);

  const cycle = await prisma.reproductiveCycle.findFirst({ where: { id: cycleId, farmId, motherAnimalId } });
  if (!cycle) throw new AppError(404, "Cycle not found");

  if (data.boarAnimalId) {
    const boar = await prisma.animal.findFirst({ where: { id: data.boarAnimalId, farmId } });
    if (!boar) throw new AppError(400, "Verraco no encontrado en esta granja", "BOAR_NOT_FOUND");
    if (boar.type !== "BOAR") throw new AppError(400, `${boar.earTag} no es un verraco`, "NOT_A_BOAR");
    if (boar.status !== "ALIVE") throw new AppError(409, `El verraco ${boar.earTag} no está activo`, "BOAR_NOT_ALIVE");
  }

  assertValidCyclePatch(cycle, data);

  // Registros con fecha antigua: solo un administrador (límite configurable por granja).
  for (const date of [data.serviceDate, data.actualFarrowDate, data.weaningDate, data.failureDate]) {
    await assertRetroactiveAllowed(farmId, date, actorUserId);
  }

  if (data.serviceDate || data.penId) {
    const mother = await prisma.animal.findFirst({
      where: { id: motherAnimalId, farmId },
      select: { pen: { select: { barn: { select: { environment: { select: { type: true } } } } } } },
    });
    let targetType: EnvironmentType | null = null;
    if (data.penId) {
      const target = await prisma.pen.findFirst({
        where: { id: data.penId, farmId },
        select: { status: true, barn: { select: { environment: { select: { type: true } } } } },
      });
      if (!target) throw new AppError(400, "Pen not found in this farm");
      if (target.status === "maintenance") throw new AppError(409, "Pen is under maintenance", "PEN_UNDER_MAINTENANCE");
      targetType = target.barn.environment.type;
    }
    // Cuarentena: la madre no puede ser servida mientras siga en una jaula de cuarentena
    // (salvo que el mismo registro la traslade a otra sección).
    const currentType = mother?.pen?.barn.environment.type ?? null;
    const effectiveType = data.penId ? targetType : currentType;
    if (data.serviceDate && effectiveType === EnvironmentType.QUARANTINE) {
      throw new AppError(409, "Mother is still in quarantine; move her before registering service", "MOTHER_IN_QUARANTINE");
    }
  }

  const { penId: servicePenId, ...cycleData } = data;
  const update: Record<string, unknown> = { ...cycleData };

  // Auto-advance status based on key dates
  if (data.serviceDate && cycle.status === CycleStatus.OPEN) {
    update.status = CycleStatus.GESTATING;
  }
  // Días de gestación de la granja (114 por defecto); si se corrige la fecha de servicio, el parto probable se recalcula.
  if (data.serviceDate && (cycle.status === CycleStatus.OPEN || cycle.status === CycleStatus.GESTATING)) {
    const farrow = new Date(data.serviceDate);
    farrow.setDate(farrow.getDate() + (await getProductionSettings(farmId)).gestationDays);
    update.expectedFarrowDate = farrow;
  }
  if (data.actualFarrowDate && cycle.status === CycleStatus.GESTATING) {
    update.status = CycleStatus.LACTATING;
  }
  if (data.weaningDate && cycle.status === CycleStatus.LACTATING) {
    update.status = CycleStatus.WEANED;
  }

  // Normalize date strings to Date objects
  if (data.serviceDate) update.serviceDate = new Date(data.serviceDate);
  if (data.actualFarrowDate) update.actualFarrowDate = new Date(data.actualFarrowDate);
  if (data.weaningDate) update.weaningDate = new Date(data.weaningDate);

  // Pérdida reproductiva: fecha de la pérdida (por defecto hoy); desde ahí cuentan los días vacía.
  if (data.status === CycleStatus.FAILED) {
    update.failureDate = data.failureDate ? new Date(data.failureDate) : new Date();
  }

  // Grupo de servicio semanal: se asigna solo según la semana del servicio.
  if (data.serviceDate) {
    update.serviceGroupId = (await ensureServiceGroup(farmId, new Date(data.serviceDate))).id;
  }

  // Traslado de la madre en la misma petición. Va primero: si la jaula no la admite,
  // no queda un servicio registrado con la madre en el lugar equivocado.
  if (servicePenId) {
    await moveAnimal(farmId, motherAnimalId, { penId: servicePenId, notes: "Traslado a reproducción por servicio" });
  }
  return prisma.$transaction(async (tx) => {
    // El primer servicio también queda como registro de servicio (luego se suman repeticiones de IA).
    if (data.serviceDate && cycle.status === CycleStatus.OPEN) {
      await tx.cycleService.create({
        data: {
          farmId,
          cycleId,
          serviceDate: new Date(data.serviceDate),
          serviceType: data.serviceType ?? cycle.serviceType ?? "NATURAL",
          boarAnimalId: data.boarAnimalId ?? null,
          doseCode: serviceExtra?.doseCode ?? null,
          technician: serviceExtra?.technician ?? null,
          notes: serviceExtra?.notes ?? null,
        },
      });
    }
    return tx.reproductiveCycle.update({
      where: { id: cycleId },
      data: update,
      include: cycleInclude,
    });
  });
}

/** Used by other services to auto-link events to the active cycle */
export async function getActiveCycleId(farmId: string, motherAnimalId: string): Promise<string | null> {
  const cycle = await getActiveCycle(farmId, motherAnimalId);
  return cycle?.id ?? null;
}

// ── Grupos de servicio semanales ──────────────────────────────────────────────

/** Lunes 00:00 UTC de la semana de `date`. */
function weekStart(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dow = (d.getUTCDay() + 6) % 7; // lunes = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d;
}

/** Semana ISO-8601 (año y número) de una fecha. */
function isoWeek(date: Date): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dayNum + 3); // jueves de la misma semana
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86_400_000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return { year: d.getUTCFullYear(), week };
}

/** Busca (o crea) el grupo de servicio de la semana de `date`. Ej.: `2026-S42`. */
export async function ensureServiceGroup(farmId: string, date: Date) {
  const { year, week } = isoWeek(date);
  const code = `${year}-S${String(week).padStart(2, "0")}`;
  const start = weekStart(date);
  const end = new Date(start.getTime() + 7 * 86_400_000 - 1);
  return prisma.serviceGroup.upsert({
    where: { farmId_code: { farmId, code } },
    update: {},
    create: { farmId, code, startDate: start, endDate: end },
  });
}

/** Asigna grupo a los ciclos con servicio que aún no lo tienen (datos anteriores a esta función). */
export async function backfillServiceGroups(farmId: string): Promise<void> {
  const pending = await prisma.reproductiveCycle.findMany({
    where: { farmId, serviceGroupId: null, serviceDate: { not: null } },
    select: { id: true, serviceDate: true },
  });
  for (const c of pending) {
    const group = await ensureServiceGroup(farmId, c.serviceDate!);
    await prisma.reproductiveCycle.update({ where: { id: c.id }, data: { serviceGroupId: group.id } });
  }
}

// ── Madres nodrizas ───────────────────────────────────────────────────────────

/**
 * Pasa lechones de la camada de una madre a otra (la que los recibe es la nodriza).
 * Ambas deben estar en lactancia; se actualizan los contadores de adoptados y cedidos de cada ciclo.
 */
export async function transferPiglets(
  farmId: string,
  fromAnimalId: string,
  fromCycleId: string,
  data: z.infer<typeof fosterSchema>,
  userId?: string,
) {
  await assertMotherBelongsToFarm(farmId, fromAnimalId);
  if (data.toAnimalId === fromAnimalId) throw new AppError(400, "Source and nurse sow must be different mothers", "SAME_MOTHER");

  const from = await prisma.reproductiveCycle.findFirst({ where: { id: fromCycleId, farmId, motherAnimalId: fromAnimalId } });
  if (!from) throw new AppError(404, "Cycle not found");
  if (from.status !== CycleStatus.LACTATING) {
    throw new AppError(409, "Only a lactating litter can give up piglets", "CYCLE_NOT_LACTATING");
  }

  const nurse = await assertMotherBelongsToFarm(farmId, data.toAnimalId);
  if (nurse.status !== "ALIVE") throw new AppError(409, "Nurse sow is not alive", "ANIMAL_NOT_ALIVE");
  const to = await getActiveCycle(farmId, data.toAnimalId);
  if (!to || to.status !== CycleStatus.LACTATING) {
    throw new AppError(409, "The nurse sow must be lactating", "NURSE_NOT_LACTATING");
  }

  const available = (from.bornAlive ?? 0) + (from.fosteredIn ?? 0) - (from.fosteredOut ?? 0) - (from.preWeaningDeaths ?? 0);
  if (data.count > available) {
    throw new AppError(400, `La camada solo tiene ${available} lechones disponibles`, "NOT_ENOUGH_PIGLETS");
  }
  assertInRange("Lechones adoptados", (to.fosteredIn ?? 0) + data.count, LIMITS.fostered);

  return prisma.$transaction(async (tx) => {
    const transfer = await tx.fosterTransfer.create({
      data: { farmId, fromCycleId: from.id, toCycleId: to.id, count: data.count, notes: data.notes ?? null, userId: userId ?? null },
    });
    await tx.reproductiveCycle.update({ where: { id: from.id }, data: { fosteredOut: (from.fosteredOut ?? 0) + data.count } });
    await tx.reproductiveCycle.update({ where: { id: to.id }, data: { fosteredIn: (to.fosteredIn ?? 0) + data.count } });
    return transfer;
  });
}

/**
 * Lechones muertos en lactancia: suma al ciclo (en la base, sin pisar lo que registró otro) y deja la causa
 * en el historial de la madre, de donde la toma el registro de mortalidad.
 */
export async function recordPigletDeaths(
  farmId: string,
  animalId: string,
  cycleId: string,
  data: z.infer<typeof pigletDeathSchema>,
  userId?: string,
) {
  await assertMotherBelongsToFarm(farmId, animalId);
  const cycle = await prisma.reproductiveCycle.findFirst({ where: { id: cycleId, farmId, motherAnimalId: animalId } });
  if (!cycle) throw new AppError(404, "Cycle not found");
  if (cycle.status !== CycleStatus.LACTATING) throw new AppError(409, "La madre no está en lactancia", "CYCLE_NOT_LACTATING");
  const available = (cycle.bornAlive ?? 0) + (cycle.fosteredIn ?? 0) - (cycle.fosteredOut ?? 0) - (cycle.preWeaningDeaths ?? 0);
  if (data.count > available) throw new AppError(400, `La camada solo tiene ${available} lechones`, "NOT_ENOUGH_PIGLETS");
  const recordedAt = data.recordedAt ? new Date(data.recordedAt) : new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const updated = await tx.reproductiveCycle.update({ where: { id: cycle.id }, data: { preWeaningDeaths: { increment: data.count } } });
    await logActivity(tx, {
      farmId,
      animalId,
      action: "UPDATED",
      userId,
      notes: data.notes ?? null,
      details: { event: "PIGLET_DEATH", cycleId: cycle.id, count: data.count, cause: data.cause },
      recordedAt,
    });
    return updated;
  });
  // Lechones muertos por enfermedad: puede ser un brote en maternidad, se avisa al veterinario.
  if (data.cause === "DISEASE") {
    const mother = await prisma.animal.findUnique({ where: { id: animalId }, select: { earTag: true } });
    await notifyHealthEvent(
      farmId,
      { title: "Lechones muertos por enfermedad", body: `${data.count} en la camada de ${mother?.earTag ?? "una madre"}${data.notes ? `: ${data.notes}` : ""}`, data: { type: "health", animalId } },
      { exceptUserId: userId },
    );
  }
  return updated;
}

/** Días en que un servicio repetido (IA) todavía pertenece al mismo celo. */
const SAME_HEAT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Registra un servicio o inseminación. El primero pasa el ciclo a gestación; los siguientes del mismo celo
 * (hasta 7 días) se suman como repeticiones. El parto probable se cuenta desde el primero.
 */
export async function addService(
  farmId: string,
  motherAnimalId: string,
  cycleId: string,
  data: z.infer<typeof addServiceSchema>,
  actorUserId?: string,
) {
  await assertMotherBelongsToFarm(farmId, motherAnimalId);
  const cycle = await prisma.reproductiveCycle.findFirst({ where: { id: cycleId, farmId, motherAnimalId } });
  if (!cycle) throw new AppError(404, "Ciclo no encontrado", "CYCLE_NOT_FOUND");

  if (cycle.status === CycleStatus.OPEN) {
    const { doseCode, technician, notes, ...first } = data;
    return patchCycle(farmId, motherAnimalId, cycleId, first, actorUserId, { doseCode, technician, notes });
  }
  if (cycle.status !== CycleStatus.GESTATING || !cycle.serviceDate) {
    throw new AppError(409, "Solo se registran servicios en un ciclo abierto o recién servido", "INVALID_CYCLE_TRANSITION");
  }
  if (cycle.pregnancyCheckDate) {
    throw new AppError(409, "El ciclo ya tiene diagnóstico de preñez; un nuevo celo es un ciclo nuevo", "PREGNANCY_ALREADY_CHECKED");
  }
  assertNotFuture("Servicio", data.serviceDate);
  const date = new Date(data.serviceDate);
  const diff = (date.getTime() - cycle.serviceDate.getTime()) / DAY_MS;
  if (diff < 0 || diff > SAME_HEAT_DAYS) {
    throw new AppError(
      400,
      `Una repetición debe ser dentro de los ${SAME_HEAT_DAYS} días del primer servicio; si volvió a celo, marca el ciclo como fallido`,
      "SERVICE_OUT_OF_HEAT",
    );
  }
  if (data.boarAnimalId) {
    const boar = await prisma.animal.findFirst({ where: { id: data.boarAnimalId, farmId } });
    if (!boar || boar.type !== "BOAR") throw new AppError(400, "Verraco no válido", "NOT_A_BOAR");
    if (boar.status !== "ALIVE") throw new AppError(409, `El verraco ${boar.earTag} no está activo`, "BOAR_NOT_ALIVE");
  }
  await assertRetroactiveAllowed(farmId, data.serviceDate, actorUserId);
  await prisma.cycleService.create({
    data: {
      farmId,
      cycleId,
      serviceDate: date,
      serviceType: data.serviceType,
      boarAnimalId: data.boarAnimalId ?? null,
      doseCode: data.doseCode ?? null,
      technician: data.technician ?? null,
      notes: data.notes ?? null,
    },
  });
  return prisma.reproductiveCycle.findUniqueOrThrow({ where: { id: cycleId }, include: cycleInclude });
}

/** Diagnóstico de preñez: si es negativo el ciclo termina como fallido (no preñada) desde esa fecha. */
export async function recordPregnancyCheck(
  farmId: string,
  motherAnimalId: string,
  cycleId: string,
  data: z.infer<typeof pregnancyCheckSchema>,
  actorUserId?: string,
) {
  await assertMotherBelongsToFarm(farmId, motherAnimalId);
  const cycle = await prisma.reproductiveCycle.findFirst({ where: { id: cycleId, farmId, motherAnimalId } });
  if (!cycle) throw new AppError(404, "Ciclo no encontrado", "CYCLE_NOT_FOUND");
  if (cycle.status !== CycleStatus.GESTATING || !cycle.serviceDate) {
    throw new AppError(409, "El diagnóstico se registra en una madre servida (en gestación)", "INVALID_CYCLE_TRANSITION");
  }
  assertNotFuture("Diagnóstico", data.checkDate);
  await assertRetroactiveAllowed(farmId, data.checkDate, actorUserId);
  const date = new Date(data.checkDate);
  const days = (date.getTime() - cycle.serviceDate.getTime()) / DAY_MS;
  if (days < 18) {
    throw new AppError(400, `El diagnóstico es confiable desde el día 18 post servicio (van ${Math.floor(days)})`, "CHECK_TOO_EARLY");
  }
  return prisma.reproductiveCycle.update({
    where: { id: cycleId },
    data: {
      pregnancyCheckDate: date,
      pregnancyCheckMethod: data.method,
      pregnancyConfirmed: data.confirmed,
      ...(data.notes ? { notes: [cycle.notes, `Diagnóstico: ${data.notes}`].filter(Boolean).join("\n") } : {}),
      ...(data.confirmed ? {} : { status: CycleStatus.FAILED, failureType: "NOT_PREGNANT", failureDate: date }),
    },
    include: cycleInclude,
  });
}
