import { prisma, AnimalType, AnimalStatus } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { logActivity } from "../../../lib/activity-logger.js";
import type { z } from "zod";
import type { createAnimalSchema, patchAnimalSchema, statusTransitionSchema, moveAnimalSchema } from "../schemas/animals.schema.js";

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

export async function listAnimals(
  farmId: string,
  query: { type?: string; status?: string; penId?: string; search?: string },
) {
  const where: Record<string, unknown> = { farmId };
  if (query.type && Object.values(AnimalType).includes(query.type as AnimalType)) where.type = query.type;
  if (query.status && Object.values(AnimalStatus).includes(query.status as AnimalStatus)) where.status = query.status;
  if (query.penId) where.penId = query.penId;
  if (query.search) where.earTag = { contains: query.search, mode: "insensitive" };

  const include = query.type === "MOTHER"
    ? {
        pen: penInclude,
        reproductiveCycles: {
          where: { status: { in: ["OPEN", "GESTATING", "LACTATING"] } },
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
    : { pen: penInclude };

  return prisma.animal.findMany({
    where,
    include,
    orderBy: [{ status: "asc" }, { earTag: "asc" }],
  });
}

export async function createAnimal(farmId: string, data: z.infer<typeof createAnimalSchema>, userId?: string) {
  const { penId, birthDate, ...rest } = data;

  if (penId) {
    const pen = await prisma.pen.findFirst({ where: { id: penId, farmId } });
    if (!pen) throw new AppError(400, "Pen not found in this farm");
    if (pen.status === "maintenance") throw new AppError(400, "Pen is under maintenance", "PEN_UNDER_MAINTENANCE");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const a = await tx.animal.create({
        data: { farmId, penId: penId ?? null, birthDate: birthDate ? new Date(birthDate) : null, ...rest },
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
    if (err.code === "P2002") throw new AppError(409, "earTag already exists in this farm", "DUPLICATE_EARTAG");
    throw e;
  }
}

export async function getAnimal(farmId: string, id: string) {
  return prisma.animal.findFirst({
    where: { id, farmId },
    include: { pen: { include: { barn: { select: { id: true, name: true } } } } },
  });
}

export async function patchAnimal(farmId: string, id: string, data: z.infer<typeof patchAnimalSchema>, userId?: string) {
  const existing = await prisma.animal.findFirst({ where: { id, farmId } });
  if (!existing) return null;
  const { birthDate, ...rest } = data;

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
  const existing = await prisma.animal.findFirst({ where: { id, farmId } });
  if (!existing) return false;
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

export async function transitionStatus(farmId: string, id: string, data: z.infer<typeof statusTransitionSchema>, userId?: string) {
  const animal = await prisma.animal.findFirst({ where: { id, farmId }, include: { pen: penInclude } });
  if (!animal) return null;
  if (animal.status !== "ALIVE") throw new AppError(409, "Animal is already inactive", "ALREADY_INACTIVE");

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
      data: { status: data.status as AnimalStatus, penId: null },
      include: { pen: penInclude },
    });
    await logActivity(tx, {
      farmId,
      animalId: id,
      action: "STATUS_CHANGE",
      userId,
      notes: data.notes ?? null,
      details: {
        from: "ALIVE",
        to: data.status,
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
    where: { animalId, farmId },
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
