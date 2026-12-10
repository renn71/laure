import { prisma, ObservationType, AnimalType } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { logActivity } from "../../../lib/activity-logger.js";
import { getActiveCycleId } from "../../reproductive-cycles/services/reproductive-cycles.service.js";
import type { z } from "zod";
import type { createObservationSchema } from "../schemas/observations.schema.js";
import { notifyHealthEvent } from "../../../lib/notify.js";

const penSel  = { select: { id: true, code: true } } as const;
const animSel = { select: { id: true, earTag: true } } as const;

async function generateAlerts(farmId: string, type: ObservationType, animalId?: string | null) {
  if (type === ObservationType.DEATH && animalId) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const deathsToday = await prisma.observation.count({
      where: { farmId, type: ObservationType.DEATH, recordedAt: { gte: today } },
    });
    if (deathsToday >= 2) {
      await prisma.alert.create({
        data: {
          farmId,
          type: "MORTALITY",
          severity: deathsToday >= 5 ? "HIGH" : "MEDIUM",
          animalId,
          message: `${deathsToday} muertes registradas hoy en la granja`,
        },
      });
    }
  }
  if (type === ObservationType.DISEASE && animalId) {
    await prisma.alert.create({
      data: {
        farmId,
        type: "DISEASE",
        severity: "MEDIUM",
        animalId,
        message: `Enfermedad detectada en animal`,
      },
    });
  }
}

export async function listObservations(
  farmId: string,
  query: { penId?: string; animalId?: string; type?: string; date?: string },
) {
  const where: Record<string, unknown> = { farmId };
  if (query.penId) where.penId = query.penId;
  if (query.animalId) where.animalId = query.animalId;
  if (query.type && Object.values(ObservationType).includes(query.type as ObservationType)) where.type = query.type;
  if (query.date) {
    const day = new Date(query.date); day.setHours(0, 0, 0, 0);
    const next = new Date(day); next.setDate(next.getDate() + 1);
    where.recordedAt = { gte: day, lt: next };
  }

  return prisma.observation.findMany({
    where,
    include: { pen: penSel, animal: animSel, photos: { select: { id: true } } },
    orderBy: { recordedAt: "desc" },
    take: 200,
  });
}

export async function createObservation(
  farmId: string,
  userId: string,
  data: z.infer<typeof createObservationSchema>,
) {
  const { penId, animalId, recordedAt, ...rest } = data;

  if (penId) {
    const pen = await prisma.pen.findFirst({ where: { id: penId, farmId } });
    if (!pen) throw new AppError(400, "Pen not found in this farm");
  }
  let cycleId: string | null = null;
  if (animalId) {
    const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
    if (!animal) throw new AppError(400, "Animal not found in this farm");
    if (animal.type === AnimalType.MOTHER) {
      cycleId = await getActiveCycleId(farmId, animalId);
    }
  }

  const obs = await prisma.observation.create({
    data: {
      farmId,
      penId: penId ?? null,
      animalId: animalId ?? null,
      cycleId,
      userId,
      recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
      ...rest,
    },
    include: { pen: penSel, animal: animSel },
  });

  await generateAlerts(farmId, obs.type, obs.animalId);
  if (obs.type === "DISEASE" || obs.type === "DEATH") {
    const where = obs.animal?.earTag ?? obs.pen?.code;
    await notifyHealthEvent(
      farmId,
      {
        title: obs.type === "DEATH" ? "Muerte registrada" : "Animal enfermo",
        body: `${where ? `${where}: ` : ""}${obs.notes || (obs.type === "DEATH" ? "Se registró una muerte." : "Se registró un animal enfermo.")}`,
        data: { type: "alert" },
      },
      { exceptUserId: userId },
    );
  }

  if (obs.animalId) {
    await logActivity(prisma, {
      farmId,
      animalId: obs.animalId,
      action: "OBSERVATION_ADDED",
      userId,
      notes: obs.notes ?? null,
      details: { type: obs.type, penCode: obs.pen?.code ?? null },
      recordedAt: obs.recordedAt,
    });
  }

  return obs;
}

export async function deleteObservation(farmId: string, id: string) {
  const existing = await prisma.observation.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Not found");
  await prisma.observation.delete({ where: { id } });
}
