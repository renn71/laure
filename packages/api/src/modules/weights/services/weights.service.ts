import { prisma, AnimalType } from "@greeet/database";
import { logActivity } from "../../../lib/activity-logger.js";
import { getActiveCycleId } from "../../reproductive-cycles/services/reproductive-cycles.service.js";
import { LIMITS, assertInRange, assertNotFuture, assertRetroactiveAllowed } from "../../../lib/data-quality.js";
import type { z } from "zod";
import type { createWeightSchema } from "../schemas/weights.schema.js";

export async function listWeights(farmId: string, animalId: string) {
  const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
  if (!animal) return null;
  return prisma.weightRecord.findMany({
    where: { animalId, farmId },
    orderBy: { recordedAt: "desc" },
    take: 100,
  });
}

export async function addWeight(farmId: string, animalId: string, userId: string, data: z.infer<typeof createWeightSchema>) {
  const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
  if (!animal) return null;

  assertInRange("Peso (kg)", data.weight, LIMITS.animalWeightKg);
  assertNotFuture("Pesaje", data.recordedAt);
  await assertRetroactiveAllowed(farmId, data.recordedAt, userId);

  const cycleId = animal.type === AnimalType.MOTHER ? await getActiveCycleId(farmId, animalId) : null;

  const { recordedAt, ...rest } = data;
  const at = recordedAt ? new Date(recordedAt) : new Date();

  const record = await prisma.$transaction(async (tx) => {
    const wr = await tx.weightRecord.create({
      data: { farmId, animalId, userId, cycleId, recordedAt: at, ...rest },
    });
    await tx.animal.update({ where: { id: animalId }, data: { weight: rest.weight } });
    await logActivity(tx, {
      farmId,
      animalId,
      action: "WEIGHT_RECORDED",
      userId,
      notes: rest.notes ?? null,
      details: { weight: rest.weight, prevWeight: animal.weight ?? null },
      recordedAt: at,
    });
    return wr;
  });

  return record;
}

export async function deleteWeight(farmId: string, animalId: string, wid: string): Promise<boolean> {
  const existing = await prisma.weightRecord.findFirst({ where: { id: wid, animalId, farmId } });
  if (!existing) return false;
  await prisma.weightRecord.delete({ where: { id: wid } });
  return true;
}
