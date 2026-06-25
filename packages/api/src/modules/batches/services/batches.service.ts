import { prisma, BatchOrigin, BatchStatus, CycleStatus, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { logBatchActivity } from "../../../lib/batch-activity-logger.js";
import { getActiveCycle } from "../../reproductive-cycles/services/reproductive-cycles.service.js";
import type { z } from "zod";
import type {
  createBatchSchema,
  weaningSchema,
  patchBatchSchema,
  transferBatchSchema,
  splitBatchSchema,
  closeBatchSchema,
  addBatchWeightSchema,
  batchEventSchema,
  listBatchesQuerySchema,
} from "../schemas/batches.schema.js";

const batchInclude = {
  environment: { select: { id: true, code: true, name: true, type: true } },
  pen:         { select: { id: true, code: true, barnId: true } },
  motherAnimal:{ select: { id: true, earTag: true } },
  sourceBatch: { select: { id: true, code: true } },
} as const;

function rethrowBatchCreateError(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    const target = e.meta?.target;
    if (Array.isArray(target) && target.some((f) => String(f).includes("code"))) {
      throw new AppError(409, "Batch code already exists in this farm", "BATCH_CODE_EXISTS");
    }
  }
  throw e;
}

type DbTx = Prisma.TransactionClient;

async function occupyPen(tx: DbTx, penId: string) {
  await tx.pen.update({ where: { id: penId }, data: { status: "occupied" } });
}

async function releasePenIfNoActiveBatch(tx: DbTx, penId: string) {
  const active = await tx.animalBatch.count({
    where: { penId, status: BatchStatus.ACTIVE },
  });
  if (active === 0) {
    await tx.pen.update({ where: { id: penId }, data: { status: "empty" } });
  }
}

export async function listBatches(
  farmId: string,
  query: z.infer<typeof listBatchesQuerySchema>,
) {
  const where: Record<string, unknown> = { farmId };
  if (query.status) where.status = query.status;
  if (query.environmentId) where.environmentId = query.environmentId;
  if (query.penId) where.penId = query.penId;
  if (query.origin) where.origin = query.origin;
  if (query.environmentType) {
    where.environment = { type: query.environmentType };
  }
  if (query.search) where.code = { contains: query.search, mode: "insensitive" };

  return prisma.animalBatch.findMany({
    where,
    include: batchInclude,
    orderBy: [{ status: "asc" }, { entryDate: "desc" }],
  });
}

export async function createBatch(
  farmId: string,
  data: z.infer<typeof createBatchSchema>,
  userId?: string,
) {
  await assertEnvironmentBelongsToFarm(farmId, data.environmentId);
  if (data.penId) await assertPenBelongsToFarm(farmId, data.penId);
  if (data.motherAnimalId) await assertAnimalBelongsToFarm(farmId, data.motherAnimalId);
  if (data.sourceBatchId) await assertBatchBelongsToFarm(farmId, data.sourceBatchId);

  const { entryDate, ...rest } = data;
  try {
    return await prisma.$transaction(async (tx) => {
      const batch = await tx.animalBatch.create({
        data: {
          farmId,
          currentQuantity: data.initialQuantity,
          entryDate: entryDate ? new Date(entryDate) : new Date(),
          ...rest,
        },
        include: batchInclude,
      });
      await logBatchActivity(tx, {
        farmId,
        batchId: batch.id,
        action: "CREATED",
        userId,
        details: { origin: batch.origin, quantity: batch.initialQuantity, penCode: batch.pen?.code },
      });
      if (data.penId) await occupyPen(tx, data.penId);
      return batch;
    });
  } catch (e) {
    rethrowBatchCreateError(e);
  }
}

export async function createWeaningBatch(
  farmId: string,
  data: z.infer<typeof weaningSchema>,
  userId?: string,
) {
  await assertEnvironmentBelongsToFarm(farmId, data.environmentId);
  if (data.penId) await assertPenBelongsToFarm(farmId, data.penId);
  if (data.motherAnimalId) await assertAnimalBelongsToFarm(farmId, data.motherAnimalId);

  const { weaningDate, quantity, avgWeightKg, cycleId, ...rest } = data;
  let cycleToLink = cycleId
    ? await prisma.reproductiveCycle.findFirst({
        where: { id: cycleId, farmId },
      })
    : null;
  if (cycleId && !cycleToLink) {
    throw new AppError(404, "Reproductive cycle not found in this farm");
  }
  if (!cycleToLink && data.motherAnimalId) {
    cycleToLink = await findCycleForWeaningBatch(farmId, data.motherAnimalId);
  }

  if (cycleToLink?.status === CycleStatus.WEANED) {
    const remaining = await getCycleWeaningRemaining(cycleToLink.id, cycleToLink.weanedCount);
    if (quantity > remaining) {
      throw new AppError(
        400,
        `Only ${remaining} piglets remain unassigned for this weaning`,
        "WEANING_QUANTITY_EXCEEDS_REMAINING",
      );
    }
  }

  const weanDate = weaningDate
    ? new Date(weaningDate)
    : cycleToLink?.weaningDate
      ? new Date(cycleToLink.weaningDate)
      : new Date();
  const resolvedAvgWeight = avgWeightKg ?? cycleToLink?.avgWeaningWeightKg ?? null;

  try {
    return await prisma.$transaction(async (tx) => {
      const batch = await tx.animalBatch.create({
        data: {
          farmId,
          origin: BatchOrigin.WEANING,
          initialQuantity: quantity,
          currentQuantity: quantity,
          avgEntryWeightKg: resolvedAvgWeight,
          avgCurrentWeightKg: resolvedAvgWeight,
          entryDate: weanDate,
          cycleId: cycleToLink?.id ?? null,
          ...rest,
        },
        include: batchInclude,
      });

      if (cycleToLink) {
        if (cycleToLink.status === CycleStatus.LACTATING) {
          await tx.reproductiveCycle.update({
            where: { id: cycleToLink.id },
            data: {
              status: CycleStatus.WEANED,
              weaningDate: weanDate,
              weanedCount: quantity,
              ...(resolvedAvgWeight != null && !cycleToLink.avgWeaningWeightKg
                ? { avgWeaningWeightKg: resolvedAvgWeight }
                : {}),
            },
          });
        }
        await tx.batchCycleLink.create({
          data: { farmId, batchId: batch.id, cycleId: cycleToLink.id },
        });
      }

      if (data.penId) await occupyPen(tx, data.penId);

      await logBatchActivity(tx, {
        farmId,
        batchId: batch.id,
        action: "CREATED",
        userId,
        details: {
          origin: "WEANING",
          quantity,
          avgWeightKg: resolvedAvgWeight,
          weightTier: data.weightTier,
          motherEarTag: batch.motherAnimal?.earTag ?? null,
          penCode: batch.pen?.code ?? null,
        },
      });
      return batch;
    });
  } catch (e) {
    rethrowBatchCreateError(e);
  }
}

export async function getBatch(farmId: string, id: string) {
  return prisma.animalBatch.findFirst({
    where: { id, farmId },
    include: {
      ...batchInclude,
      derivedBatches: { select: { id: true, code: true, status: true, environmentId: true } },
      weightRecords: {
        orderBy: { recordedAt: "desc" },
        take: 50,
        include: { user: { select: { id: true, firstName: true, lastName: true } } },
      },
    },
  });
}

export async function patchBatch(
  farmId: string,
  id: string,
  data: z.infer<typeof patchBatchSchema>,
) {
  const batch = await prisma.animalBatch.findFirst({ where: { id, farmId } });
  if (!batch) return null;
  if (batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, "Batch is not active", "BATCH_NOT_ACTIVE");
  }
  if (data.penId !== undefined && data.penId !== null) {
    await assertPenBelongsToFarm(farmId, data.penId);
  }

  const oldPenId = batch.penId;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.animalBatch.update({
      where: { id },
      data: {
        ...(data.penId !== undefined && { penId: data.penId }),
        ...(data.currentQuantity !== undefined && { currentQuantity: data.currentQuantity }),
        ...(data.avgCurrentWeightKg !== undefined && { avgCurrentWeightKg: data.avgCurrentWeightKg }),
        ...(data.notes !== undefined && { notes: data.notes }),
      },
      include: batchInclude,
    });

    if (data.penId !== undefined) {
      const newPenId = data.penId;
      if (oldPenId && oldPenId !== newPenId) {
        await releasePenIfNoActiveBatch(tx, oldPenId);
      }
      if (newPenId && newPenId !== oldPenId) {
        await occupyPen(tx, newPenId);
      }
    }

    return updated;
  });
}

export async function transferBatch(
  farmId: string,
  id: string,
  data: z.infer<typeof transferBatchSchema>,
  userId?: string,
) {
  const batch = await prisma.animalBatch.findFirst({ where: { id, farmId } });
  if (!batch) return null;
  if (batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, "Batch is not active", "BATCH_NOT_ACTIVE");
  }

  await assertEnvironmentBelongsToFarm(farmId, data.environmentId);
  if (data.penId) await assertPenBelongsToFarm(farmId, data.penId);

  const newCode = data.newCode ?? `${batch.code}-T`;
  const oldPenId = batch.penId;

  return prisma.$transaction(async (tx) => {
    await tx.animalBatch.update({
      where: { id },
      data: { status: BatchStatus.TRANSFERRED, penId: null },
    });

    if (oldPenId) {
      await releasePenIfNoActiveBatch(tx, oldPenId);
    }

    const newBatch = await tx.animalBatch.create({
      data: {
        farmId,
        code: newCode,
        environmentId: data.environmentId,
        penId: data.penId ?? null,
        origin: BatchOrigin.TRANSFER,
        status: BatchStatus.ACTIVE,
        initialQuantity: batch.currentQuantity,
        currentQuantity: batch.currentQuantity,
        avgEntryWeightKg: batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg,
        avgCurrentWeightKg: batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg,
        sourceBatchId: id,
        notes: data.notes ?? null,
      },
      include: batchInclude,
    });

    if (data.penId) {
      await occupyPen(tx, data.penId);
    }

    await logBatchActivity(tx, {
      farmId,
      batchId: id,
      action: "TRANSFERRED",
      userId,
      notes: data.notes ?? null,
      details: { toCode: newCode, toEnvironmentId: data.environmentId, quantity: batch.currentQuantity },
    });
    await logBatchActivity(tx, {
      farmId,
      batchId: newBatch.id,
      action: "TRANSFER_RECEIVED",
      userId,
      details: { fromCode: batch.code, quantity: newBatch.initialQuantity, penCode: newBatch.pen?.code ?? null },
    });

    return newBatch;
  });
}

export async function closeBatch(
  farmId: string,
  id: string,
  data: z.infer<typeof closeBatchSchema>,
  userId?: string,
) {
  const batch = await prisma.animalBatch.findFirst({ where: { id, farmId } });
  if (!batch) return null;
  if (batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, "Batch is not active", "BATCH_NOT_ACTIVE");
  }

  const oldPenId = batch.penId;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.animalBatch.update({
      where: { id },
      data: {
        status: data.status as BatchStatus,
        notes: data.notes ?? batch.notes,
        penId: null,
      },
      include: batchInclude,
    });

    if (oldPenId) {
      await releasePenIfNoActiveBatch(tx, oldPenId);
    }

    await logBatchActivity(tx, {
      farmId,
      batchId: id,
      action: "CLOSED",
      userId,
      notes: data.notes ?? null,
      details: { status: data.status, quantity: batch.currentQuantity },
    });
    return updated;
  });
}

export async function splitBatch(
  farmId: string,
  id: string,
  data: z.infer<typeof splitBatchSchema>,
  userId?: string,
) {
  const batch = await prisma.animalBatch.findFirst({ where: { id, farmId } });
  if (!batch) return null;
  if (batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, "Batch is not active", "BATCH_NOT_ACTIVE");
  }
  if (data.quantity >= batch.currentQuantity) {
    throw new AppError(400, "Split quantity must be less than current batch quantity", "INVALID_SPLIT_QUANTITY");
  }

  const targetEnvId = data.environmentId ?? batch.environmentId;
  await assertEnvironmentBelongsToFarm(farmId, targetEnvId);
  if (data.penId) await assertPenBelongsToFarm(farmId, data.penId);

  const newCode = data.newCode ?? `${batch.code}-S${Date.now().toString(36).slice(-4).toUpperCase()}`;

  return prisma.$transaction(async (tx) => {
    const remaining = batch.currentQuantity - data.quantity;
    await tx.animalBatch.update({
      where: { id },
      data: { currentQuantity: remaining },
    });

    const newBatch = await tx.animalBatch.create({
      data: {
        farmId,
        code: newCode,
        environmentId: targetEnvId,
        penId: data.penId ?? null,
        origin: BatchOrigin.TRANSFER,
        status: BatchStatus.ACTIVE,
        initialQuantity: data.quantity,
        currentQuantity: data.quantity,
        avgEntryWeightKg: data.avgWeightKg ?? batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg,
        avgCurrentWeightKg: data.avgWeightKg ?? batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg,
        sourceBatchId: id,
        notes: data.notes ?? null,
      },
      include: batchInclude,
    });

    await logBatchActivity(tx, {
      farmId, batchId: id, action: "QUANTITY_UPDATED", userId,
      details: { reason: "SPLIT", splitTo: newCode, newQuantity: remaining, splitQuantity: data.quantity },
    });
    if (data.penId) {
      await occupyPen(tx, data.penId);
    }

    await logBatchActivity(tx, {
      farmId, batchId: newBatch.id, action: "TRANSFER_RECEIVED", userId,
      details: { fromCode: batch.code, quantity: data.quantity },
    });

    return newBatch;
  });
}

export async function recordBatchMortality(
  farmId: string,
  id: string,
  data: z.infer<typeof batchEventSchema>,
  userId?: string,
) {
  const batch = await prisma.animalBatch.findFirst({ where: { id, farmId } });
  if (!batch) return null;
  if (batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, "Batch is not active", "BATCH_NOT_ACTIVE");
  }
  if (data.count > batch.currentQuantity) {
    throw new AppError(
      400,
      "Mortality count exceeds current batch quantity",
      "MORTALITY_EXCEEDS_QUANTITY",
    );
  }

  const newQty = batch.currentQuantity - data.count;
  const oldPenId = batch.penId;
  const recordedAt = data.recordedAt ? new Date(data.recordedAt) : new Date();

  return prisma.$transaction(async (tx) => {
    const updated = await tx.animalBatch.update({
      where: { id },
      data: {
        currentQuantity: newQty,
        ...(newQty === 0 ? { status: BatchStatus.CLOSED, penId: null } : {}),
      },
      include: batchInclude,
    });

    if (newQty === 0 && oldPenId) {
      await releasePenIfNoActiveBatch(tx, oldPenId);
    }

    await logBatchActivity(tx, {
      farmId,
      batchId: id,
      action: "QUANTITY_UPDATED",
      userId,
      notes: data.notes ?? null,
      recordedAt,
      details: {
        reason: "MORTALITY",
        count: data.count,
        previousQuantity: batch.currentQuantity,
        newQuantity: newQty,
      },
    });

    return updated;
  });
}

export async function addBatchWeight(
  farmId: string,
  batchId: string,
  data: z.infer<typeof addBatchWeightSchema>,
  userId?: string,
) {
  const batch = await prisma.animalBatch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) return null;

  const { recordedAt, ...rest } = data;

  return prisma.$transaction(async (tx) => {
    const record = await tx.batchWeightRecord.create({
      data: {
        farmId,
        batchId,
        userId: userId ?? null,
        recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
        ...rest,
      },
      include: { user: { select: { id: true, firstName: true, lastName: true } } },
    });

    await tx.animalBatch.update({
      where: { id: batchId },
      data: {
        avgCurrentWeightKg: data.avgWeightKg,
        currentQuantity: data.quantity,
      },
    });

    await logBatchActivity(tx, {
      farmId,
      batchId,
      action: "WEIGHT_RECORDED",
      userId,
      notes: data.notes ?? null,
      details: {
        avgWeightKg: data.avgWeightKg,
        quantity: data.quantity,
        prevWeightKg: batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg,
      },
    });

    return record;
  });
}

export async function listBatchWeights(farmId: string, batchId: string) {
  const batch = await prisma.animalBatch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) return null;

  return prisma.batchWeightRecord.findMany({
    where: { batchId },
    include: { user: { select: { id: true, firstName: true, lastName: true } } },
    orderBy: { recordedAt: "desc" },
  });
}

export async function deleteBatchWeight(farmId: string, batchId: string, recordId: string, userId?: string) {
  const record = await prisma.batchWeightRecord.findFirst({
    where: { id: recordId, batchId, farmId },
  });
  if (!record) return false;

  await prisma.$transaction(async (tx) => {
    await tx.batchWeightRecord.delete({ where: { id: recordId } });
    await logBatchActivity(tx, {
      farmId,
      batchId,
      action: "WEIGHT_DELETED",
      userId,
      details: { avgWeightKg: record.avgWeightKg, quantity: record.quantity },
    });
  });
  return true;
}

export async function getBatchActivityLog(farmId: string, batchId: string) {
  const batch = await prisma.animalBatch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) return null;
  return prisma.batchActivityLog.findMany({
    where: { batchId, farmId },
    include: { user: { select: { id: true, firstName: true, lastName: true } } },
    orderBy: { recordedAt: "desc" },
    take: 500,
  });
}

export async function listPendingWeanings(farmId: string) {
  const since = new Date();
  since.setDate(since.getDate() - 45);

  const cycles = await prisma.reproductiveCycle.findMany({
    where: {
      farmId,
      status: CycleStatus.WEANED,
      weaningDate: { gte: since },
      weanedCount: { gt: 0 },
    },
    select: {
      id: true,
      cycleNumber: true,
      weaningDate: true,
      weanedCount: true,
      bornAlive: true,
      bornDead: true,
      avgBirthWeightKg: true,
      avgWeaningWeightKg: true,
      actualFarrowDate: true,
      notes: true,
      mother: { select: { id: true, earTag: true } },
      animalBatches: {
        where: { status: BatchStatus.ACTIVE },
        select: { initialQuantity: true },
      },
    },
    orderBy: { weaningDate: "asc" },
  });

  return cycles
    .map(({ animalBatches, weanedCount, ...cycle }) => {
      const assignedCount = animalBatches.reduce((sum, b) => sum + b.initialQuantity, 0);
      const remainingCount = Math.max(0, (weanedCount ?? 0) - assignedCount);
      return { ...cycle, weanedCount, assignedCount, remainingCount };
    })
    .filter((c) => c.remainingCount > 0);
}

// ─── helpers ──────────────────────────────────────────────────────────────────

async function getCycleWeaningRemaining(cycleId: string, weanedCount: number | null): Promise<number> {
  if (weanedCount == null || weanedCount <= 0) return 0;
  const agg = await prisma.animalBatch.aggregate({
    where: { cycleId, status: BatchStatus.ACTIVE },
    _sum: { initialQuantity: true },
  });
  return Math.max(0, weanedCount - (agg._sum.initialQuantity ?? 0));
}

async function findCycleForWeaningBatch(farmId: string, motherAnimalId: string) {
  const active = await getActiveCycle(farmId, motherAnimalId);
  if (active?.status === CycleStatus.LACTATING) return active;

  const candidates = await prisma.reproductiveCycle.findMany({
    where: {
      farmId,
      motherAnimalId,
      status: CycleStatus.WEANED,
      weanedCount: { gt: 0 },
    },
    orderBy: { weaningDate: "desc" },
  });

  for (const cycle of candidates) {
    const remaining = await getCycleWeaningRemaining(cycle.id, cycle.weanedCount);
    if (remaining > 0) return cycle;
  }
  return null;
}

async function assertEnvironmentBelongsToFarm(farmId: string, environmentId: string) {
  const env = await prisma.environment.findFirst({ where: { id: environmentId, farmId } });
  if (!env) throw new AppError(400, "Environment not found in this farm");
}

async function assertPenBelongsToFarm(farmId: string, penId: string) {
  const pen = await prisma.pen.findFirst({ where: { id: penId, farmId } });
  if (!pen) throw new AppError(400, "Pen not found in this farm");
}

async function assertAnimalBelongsToFarm(farmId: string, animalId: string) {
  const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
  if (!animal) throw new AppError(400, "Animal not found in this farm");
}

async function assertBatchBelongsToFarm(farmId: string, batchId: string) {
  const batch = await prisma.animalBatch.findFirst({ where: { id: batchId, farmId } });
  if (!batch) throw new AppError(400, "Source batch not found in this farm");
}
