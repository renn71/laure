import { prisma, AnimalType, CycleStatus } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type { createCycleSchema, patchCycleSchema } from "../schemas/reproductive-cycles.schema.js";

const cycleInclude = {
  mother: { select: { id: true, earTag: true } },
  boar:   { select: { id: true, earTag: true } },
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
  await assertMotherBelongsToFarm(farmId, motherAnimalId);

  const existingActive = await getActiveCycle(farmId, motherAnimalId);
  if (existingActive) throw new AppError(400, "Mother already has an active cycle", "ACTIVE_CYCLE_EXISTS");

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

export async function patchCycle(
  farmId: string,
  motherAnimalId: string,
  cycleId: string,
  data: z.infer<typeof patchCycleSchema>,
) {
  await assertMotherBelongsToFarm(farmId, motherAnimalId);

  const cycle = await prisma.reproductiveCycle.findFirst({ where: { id: cycleId, farmId, motherAnimalId } });
  if (!cycle) throw new AppError(404, "Cycle not found");

  if (data.boarAnimalId) {
    const boar = await prisma.animal.findFirst({ where: { id: data.boarAnimalId, farmId } });
    if (!boar) throw new AppError(400, "Boar not found in this farm");
  }

  const update: Record<string, unknown> = { ...data };

  // Auto-advance status based on key dates
  if (data.serviceDate && cycle.status === CycleStatus.OPEN) {
    update.status = CycleStatus.GESTATING;
    // 114 days gestation
    const farrow = new Date(data.serviceDate);
    farrow.setDate(farrow.getDate() + 114);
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

  return prisma.reproductiveCycle.update({
    where: { id: cycleId },
    data: update,
    include: cycleInclude,
  });
}

/** Used by other services to auto-link events to the active cycle */
export async function getActiveCycleId(farmId: string, motherAnimalId: string): Promise<string | null> {
  const cycle = await getActiveCycle(farmId, motherAnimalId);
  return cycle?.id ?? null;
}
