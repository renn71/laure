import { featureOn } from "../../../core/farm-features.js";
import { getProductionSettings } from "../../../lib/production-settings.js";
import { assertPeriodOpen } from "../../finance/services/accounting.service.js";
import { assertPlanLimit } from "../../../lib/plan-limits.js";
import { prisma, AnimalType, AnimalStatus, CycleStatus, ReproLossType, CashDirection, CashSource, type Prisma } from "@greeet/database";
import { postCashMovement, resolveCashAccountId } from "../../finance/services/cash.service.js";
import { AppError } from "../../../core/errors.js";
import { logActivity } from "../../../lib/activity-logger.js";
import { LIMITS, assertInRange, assertNotFuture, assertRetroactiveAllowed } from "../../../lib/data-quality.js";
import type { z } from "zod";
import type { createAnimalSchema, patchAnimalSchema, moveAnimalSchema, sellAnimalSchema } from "../schemas/animals.schema.js";

export const penInclude = {
  select: {
    id: true,
    code: true,
    barnId: true,
    barn: { select: { environmentId: true, environment: { select: { type: true } } } },
  },
} as const;
export const penDetailInclude = {
  include: { barn: { select: { id: true, name: true } } },
} as const;

/** Padre debe ser un verraco y madre una madre de la misma granja; un animal no puede ser su propio padre. */
async function assertParents(farmId: string, sireId?: string | null, damId?: string | null, selfId?: string) {
  if (sireId) {
    if (sireId === selfId) throw new AppError(400, "An animal cannot be its own sire", "INVALID_PARENT");
    const sire = await prisma.animal.findFirst({ where: { id: sireId, farmId }, select: { type: true } });
    if (!sire) throw new AppError(400, "Sire not found in this farm", "INVALID_PARENT");
    if (sire.type !== AnimalType.BOAR) throw new AppError(400, "Sire must be a boar", "INVALID_PARENT");
  }
  if (damId) {
    if (damId === selfId) throw new AppError(400, "An animal cannot be its own dam", "INVALID_PARENT");
    const dam = await prisma.animal.findFirst({ where: { id: damId, farmId }, select: { type: true } });
    if (!dam) throw new AppError(400, "Dam not found in this farm", "INVALID_PARENT");
    if (dam.type !== AnimalType.MOTHER) throw new AppError(400, "Dam must be a mother", "INVALID_PARENT");
  }
}

export async function listAnimals(
  farmId: string,
  query: { type?: string; status?: string; penId?: string; search?: string },
  scope: { full: AnimalType[]; pick: AnimalType[] },
) {
  const asked = Object.values(AnimalType).find((t) => t === query.type);
  const types = [...scope.full, ...scope.pick].filter((t) => !asked || t === asked);
  const where: Record<string, unknown> = { farmId, type: { in: types } };
  if (query.status && Object.values(AnimalStatus).includes(query.status as AnimalStatus)) where.status = query.status;
  if (query.penId) where.penId = query.penId;
  if (query.search) where.earTag = { contains: query.search, mode: "insensitive" };

  const include = query.type === "MOTHER"
    ? {
        pen: penInclude,
        _count: { select: { reproductiveCycles: true } },
        reproductiveCycles: {
          where: { status: { in: [CycleStatus.OPEN, CycleStatus.GESTATING, CycleStatus.LACTATING] } },
          orderBy: { createdAt: "desc" as const },
          take: 1,
          select: {
            id: true,
            status: true,
            actualFarrowDate: true,
            expectedFarrowDate: true,
            bornAlive: true,
          },
        },
      }
    : { pen: penInclude, _count: { select: { reproductiveCycles: true } } };

  const animals = await prisma.animal.findMany({
    where,
    include,
    orderBy: [{ status: "asc" }, { earTag: "asc" }],
  });
  // De los que solo puede elegir en un formulario no se envía la ficha (peso, costo, notas, ciclos).
  return animals.map((a) =>
    scope.full.includes(a.type) ? a : { id: a.id, farmId: a.farmId, earTag: a.earTag, type: a.type, status: a.status, penId: a.penId, pen: a.pen },
  );
}

/** `imported`: hato que ya estaba en la granja al cargar el sistema, no entra en cuarentena. */
export async function createAnimal(farmId: string, data: z.infer<typeof createAnimalSchema>, userId?: string, imported = false) {
  const { penId, birthDate, entryDate, ...rest } = data;
  assertInRange("Peso (kg)", rest.weight, LIMITS.animalWeightKg);
  assertNotFuture("Fecha de nacimiento", birthDate);
  assertNotFuture("Fecha de ingreso", entryDate);
  if (rest.purchaseCostBob != null && rest.origin !== "PURCHASED") {
    throw new AppError(400, "El costo de compra solo aplica a animales comprados", "INVALID_ORIGIN");
  }
  await assertParents(farmId, rest.sireId, rest.damId);
  await assertPlanLimit(farmId, "animals");

  if (penId) {
    const pen = await prisma.pen.findFirst({ where: { id: penId, farmId } });
    if (!pen) throw new AppError(400, "Pen not found in this farm");
    if (pen.status === "maintenance") throw new AppError(400, "Pen is under maintenance", "PEN_UNDER_MAINTENANCE");
  }

  const quarantine = rest.origin === "PURCHASED" && !imported && (await featureOn(farmId, "quarantine")) ? (await getProductionSettings(farmId)).quarantineDays : 0;
  const quarantineUntil = quarantine > 0 ? new Date(new Date(entryDate ?? Date.now()).getTime() + quarantine * 86_400_000) : null;

  try {
    return await prisma.$transaction(async (tx) => {
      const a = await tx.animal.create({
        data: {
          farmId,
          penId: penId ?? null,
          birthDate: birthDate ? new Date(birthDate) : null,
          entryDate: entryDate ? new Date(entryDate) : new Date(),
          ...rest,
          quarantineUntil,
        },
        include: { pen: penInclude },
      });
      if (penId) {
        await tx.animalLocationHistory.create({ data: { animalId: a.id, penId } });
        await tx.pen.update({ where: { id: penId }, data: { status: "occupied" } });
      }
      await logActivity(tx, {
        farmId,
        animalId: a.id,
        action: "REGISTERED",
        userId,
        details: {
          earTag: a.earTag,
          type: a.type,
          breed: a.breed ?? null,
          penCode: a.pen?.code ?? null,
          weight: a.weight ?? null,
        },
      });
      return a;
    });
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (err.code === "P2002") throw new AppError(409, "Ya existe un animal con ese arete en la granja", "DUPLICATE_EARTAG");
    throw e;
  }
}

export async function getAnimal(farmId: string, id: string) {
  return prisma.animal.findFirst({
    where: { id, farmId },
    include: {
      pen: { include: { barn: { select: { id: true, name: true } } } },
      sire: { select: { id: true, earTag: true } },
      dam: { select: { id: true, earTag: true } },
      _count: { select: { offspringAsSire: true, offspringAsDam: true } },
    },
  });
}

export async function patchAnimal(farmId: string, id: string, data: z.infer<typeof patchAnimalSchema>, userId?: string) {
  const existing = await prisma.animal.findFirst({ where: { id, farmId } });
  if (!existing) return null;
  const { birthDate, ...rest } = data;
  assertInRange("Peso (kg)", rest.weight, LIMITS.animalWeightKg);
  assertNotFuture("Fecha de nacimiento", birthDate);
  await assertParents(farmId, rest.sireId, rest.damId, id);

  const updated = await prisma.animal.update({
    where: { id },
    data: { ...rest, ...(birthDate !== undefined ? { birthDate: birthDate ? new Date(birthDate) : null } : {}) },
    include: { pen: penInclude },
  });

  const changedFields: Record<string, unknown> = {};
  if (rest.breed !== undefined && rest.breed !== existing.breed) changedFields.breed = { from: existing.breed, to: rest.breed };
  if (rest.notes !== undefined && rest.notes !== existing.notes) changedFields.notes = { from: existing.notes, to: rest.notes };
  if (rest.weight !== undefined && rest.weight !== existing.weight) changedFields.weight = { from: existing.weight, to: rest.weight };
  if (birthDate !== undefined) {
    const prev = existing.birthDate?.toISOString().split("T")[0] ?? null;
    const next = birthDate ?? null;
    if (prev !== next) changedFields.birthDate = { from: prev, to: next };
  }

  if (Object.keys(changedFields).length > 0) {
    await logActivity(prisma, {
      farmId,
      animalId: id,
      action: "UPDATED",
      userId,
      details: { changes: changedFields },
    });
  }

  return updated;
}

export async function deleteAnimal(farmId: string, id: string): Promise<boolean> {
  const existing = await prisma.animal.findFirst({
    where: { id, farmId },
    include: { _count: { select: { reproductiveCycles: true, weightRecords: true, inventoryMovements: true, weanedBatches: true, boarServices: true, cycleServices: true } } },
  });
  if (!existing) return false;
  const history = Object.values(existing._count).reduce((s, n) => s + n, 0) + (await prisma.animalSale.count({ where: { animalId: id } }));
  if (history > 0) {
    // Con historia productiva no se borra (se perderían ciclos, pesajes y costos): se da de baja.
    throw new AppError(409, "El animal tiene historial; dale de baja como muerto o descartado en lugar de borrarlo", "HAS_HISTORY");
  }
  if (existing.penId) {
    await prisma.$transaction(async (tx) => {
      await tx.animal.delete({ where: { id } });
      const remaining = await tx.animal.count({ where: { penId: existing.penId!, status: "ALIVE" } });
      if (remaining === 0) await tx.pen.update({ where: { id: existing.penId! }, data: { status: "empty" } });
    });
  } else {
    await prisma.animal.delete({ where: { id } });
  }
  return true;
}

const EXIT_LABELS: Record<string, string> = { DEAD: "Muerte", SOLD: "Venta de descarte", DISCARDED: "Descarte" };
const CAUSE_LABELS: Record<string, string> = {
  DISEASE: "enfermedad", CRUSHING: "aplastamiento", LOW_WEIGHT: "bajo peso", ACCIDENT: "accidente",
  BIRTH: "parto", UNKNOWN: "causa desconocida", OTHER: "otra causa",
};

export async function transitionStatus(
  farmId: string,
  id: string,
  data: { status: "DEAD" | "SOLD" | "DISCARDED"; cause?: string; notes?: string; exitDate?: string },
  userId?: string,
  inTx?: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const animal = await prisma.animal.findFirst({ where: { id, farmId }, include: { pen: penInclude } });
  if (!animal) return null;
  if (animal.status !== "ALIVE") throw new AppError(409, "El animal ya está dado de baja", "ALREADY_INACTIVE");
  assertNotFuture("Fecha de salida", data.exitDate);
  const exitDate = data.exitDate ? new Date(data.exitDate) : new Date();
  const exitReason = [EXIT_LABELS[data.status], data.cause ? CAUSE_LABELS[data.cause] : null].filter(Boolean).join(" — ");

  return prisma.$transaction(async (tx) => {
    if (animal.penId) {
      await tx.animalLocationHistory.updateMany({
        where: { animalId: id, exitedAt: null },
        data: { exitedAt: new Date() },
      });
      const remaining = await tx.animal.count({
        where: { penId: animal.penId, status: "ALIVE", NOT: { id } },
      });
      if (remaining === 0) await tx.pen.update({ where: { id: animal.penId }, data: { status: "empty" } });
    }
    const updated = await tx.animal.update({
      where: { id },
      data: { status: data.status as AnimalStatus, penId: null, exitDate, exitReason },
      include: { pen: penInclude },
    });
    if (inTx) await inTx(tx);
    if (animal.type === AnimalType.MOTHER) {
      // Una madre fuera de la granja no puede seguir con un ciclo abierto ni generar alertas.
      await tx.reproductiveCycle.updateMany({
        where: {
          farmId,
          motherAnimalId: id,
          status: { in: [CycleStatus.OPEN, CycleStatus.GESTATING, CycleStatus.LACTATING] },
        },
        data: {
          status: CycleStatus.FAILED,
          failureType: data.status === "DEAD" ? ReproLossType.MOTHER_DEATH : ReproLossType.OTHER,
          failureDate: new Date(),
        },
      });
      await tx.alert.updateMany({
        where: { farmId, animalId: id, resolvedAt: null },
        data: { isRead: true, resolvedAt: new Date() },
      });
    }
    await logActivity(tx, {
      farmId,
      animalId: id,
      action: "STATUS_CHANGE",
      userId,
      notes: data.notes ?? null,
      recordedAt: exitDate,
      details: {
        from: "ALIVE",
        to: data.status,
        cause: data.cause ?? null,
        prevPenCode: animal.pen?.code ?? null,
      },
    });
    return updated;
  });
}

export async function moveAnimal(farmId: string, id: string, data: z.infer<typeof moveAnimalSchema>, userId?: string) {
  const animal = await prisma.animal.findFirst({ where: { id, farmId }, include: { pen: penInclude } });
  if (!animal) return null;
  if (animal.status !== "ALIVE") throw new AppError(409, "Animal is not alive", "ANIMAL_NOT_ALIVE");

  const { penId: newPenId, notes } = data;
  if (newPenId === animal.penId) return animal;

  let newPen: { code: string } | null = null;
  if (newPenId !== null) {
    const pen = await prisma.pen.findFirst({ where: { id: newPenId, farmId } });
    if (!pen) throw new AppError(400, "Pen not found in this farm");
    if (pen.status === "maintenance") throw new AppError(409, "Pen is under maintenance", "PEN_UNDER_MAINTENANCE");
    newPen = pen;
  }

  return prisma.$transaction(async (tx) => {
    if (animal.penId) {
      await tx.animalLocationHistory.updateMany({
        where: { animalId: id, exitedAt: null },
        data: { exitedAt: new Date() },
      });
      const remaining = await tx.animal.count({
        where: { penId: animal.penId, status: "ALIVE", NOT: { id } },
      });
      if (remaining === 0) await tx.pen.update({ where: { id: animal.penId }, data: { status: "empty" } });
    }
    if (newPenId !== null) {
      await tx.animalLocationHistory.create({ data: { animalId: id, penId: newPenId, notes: notes ?? null } });
      await tx.pen.update({ where: { id: newPenId }, data: { status: "occupied" } });
    }
    const updated = await tx.animal.update({
      where: { id },
      data: { penId: newPenId },
      include: { pen: penInclude },
    });
    await logActivity(tx, {
      farmId,
      animalId: id,
      action: newPenId ? "PEN_MOVE" : "PEN_REMOVED",
      userId,
      notes: notes ?? null,
      details: {
        fromPenCode: animal.pen?.code ?? null,
        toPenCode: newPen?.code ?? null,
      },
    });
    return updated;
  });
}

export async function getLocationHistory(farmId: string, animalId: string) {
  const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
  if (!animal) return null;
  return prisma.animalLocationHistory.findMany({
    where: { animalId },
    include: { pen: penDetailInclude },
    orderBy: { enteredAt: "desc" },
  });
}

export async function getAnimalTreatments(farmId: string, animalId: string) {
  const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
  if (!animal) return null;
  return prisma.inventoryMovement.findMany({
    where: { animalId, farmId, voidedAt: null },
    include: { item: { select: { id: true, name: true, unit: true, category: true } } },
    orderBy: { recordedAt: "desc" },
    take: 200,
  });
}

export async function getActivityLog(farmId: string, animalId: string) {
  const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
  if (!animal) return null;
  return prisma.animalActivityLog.findMany({
    where: { animalId, farmId },
    include: { user: { select: { id: true, firstName: true, lastName: true } } },
    orderBy: { recordedAt: "desc" },
    take: 500,
  });
}

/**
 * Venta de un reproductor de descarte (madre o verraco): da de baja al animal, registra el ingreso
 * y, si se cobró en el momento, la entrada de dinero en caja.
 */
export async function sellAnimal(farmId: string, id: string, data: z.infer<typeof sellAnimalSchema>, userId?: string) {
  const animal = await prisma.animal.findFirst({ where: { id, farmId } });
  if (!animal) return null;
  if (animal.type !== AnimalType.MOTHER && animal.type !== AnimalType.BOAR) {
    throw new AppError(400, "Solo se venden así madres y verracos; los lechones y cerdos de engorde se venden por lote", "USE_BATCH_SALE");
  }
  const lactating = await prisma.reproductiveCycle.count({ where: { motherAnimalId: id, status: CycleStatus.LACTATING } });
  if (lactating > 0) throw new AppError(409, "La madre está en lactancia: desteta la camada antes de venderla", "MOTHER_LACTATING");
  if (data.customerId) {
    const c = await prisma.customer.findFirst({ where: { id: data.customerId, farmId } });
    if (!c) throw new AppError(400, "Cliente no encontrado", "CUSTOMER_NOT_FOUND");
  }
  await assertRetroactiveAllowed(farmId, data.soldAt, userId);
  const soldAt = new Date(data.soldAt);
  if (animal.quarantineUntil && animal.quarantineUntil > soldAt && (await featureOn(farmId, "quarantine"))) {
    throw new AppError(409, `El animal está en cuarentena hasta el ${animal.quarantineUntil.toISOString().slice(0, 10)}`, "QUARANTINE_ACTIVE");
  }
  if (animal.withdrawalUntil && animal.withdrawalUntil > soldAt && (await featureOn(farmId, "withdrawal"))) {
    throw new AppError(409, `El animal está en período de retiro hasta el ${animal.withdrawalUntil.toISOString().slice(0, 10)}`, "WITHDRAWAL_ACTIVE");
  }
  await assertPeriodOpen(prisma, farmId, soldAt);

  return transitionStatus(farmId, id, { status: "SOLD", notes: data.notes, exitDate: data.soldAt }, userId, async (tx) => {
    const cashAccountId = data.paid ? await resolveCashAccountId(tx, farmId, data.cashAccountId) : null;
    await tx.animalSale.create({
      data: {
        farmId,
        animalId: id,
        customerId: data.customerId ?? null,
        soldAt,
        weightKg: data.weightKg ?? null,
        amountBob: Number(data.amountBob.toFixed(2)),
        paymentMethod: data.paymentMethod ?? null,
        cashAccountId,
        notes: data.notes ?? null,
      },
    });
    if (cashAccountId) {
      await postCashMovement(tx, {
        farmId,
        cashAccountId,
        direction: CashDirection.IN,
        source: CashSource.OTHER,
        amountBob: Number(data.amountBob.toFixed(2)),
        concept: `Venta de descarte — ${animal.earTag}`,
        occurredAt: soldAt,
        paymentMethod: data.paymentMethod ?? null,
      });
    }
  });
}

export async function listAnimalSales(farmId: string, from?: Date, to?: Date) {
  return prisma.animalSale.findMany({
    where: { farmId, ...(from || to ? { soldAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}) },
    include: { animal: { select: { id: true, earTag: true, type: true } }, customer: { select: { id: true, name: true } } },
    orderBy: { soldAt: "desc" },
    take: 500,
  });
}
