import { featureOn } from "../../../core/farm-features.js";
import { getProductionSettings } from "../../../lib/production-settings.js";
import { prisma, BatchOrigin, BatchStatus, CycleStatus, Prisma } from "@greeet/database";
import { movementWarning } from "../../../lib/senasag.js";
import { AppError } from "../../../core/errors.js";
import { transferBatchCost } from "../../sales/services/sales-cost.service.js";
import { logBatchActivity } from "../../../lib/batch-activity-logger.js";
import { getActiveCycle } from "../../reproductive-cycles/services/reproductive-cycles.service.js";
import { LIMITS, assertInRange, assertNotFuture, assertRetroactiveAllowed } from "../../../lib/data-quality.js";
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

/** Código libre en la granja: `BASE`, `BASE2`, `BASE3`… */
async function uniqueBatchCode(tx: DbTx, farmId: string, base: string) {
  const taken = new Set(
    (await tx.animalBatch.findMany({ where: { farmId, code: { startsWith: base } }, select: { code: true } })).map((b) => b.code),
  );
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}${i}`)) return `${base}${i}`;
}

/** Datos de origen que el lote hijo hereda (madre, camada, nacimiento, retiro sanitario). */
function lineageOf(batch: { motherAnimalId: string | null; cycleId: string | null; birthDate: Date | null; withdrawalUntil: Date | null; quarantineUntil: Date | null }) {
  return {
    motherAnimalId: batch.motherAnimalId,
    cycleId: batch.cycleId,
    birthDate: batch.birthDate,
    withdrawalUntil: batch.withdrawalUntil,
    quarantineUntil: batch.quarantineUntil,
  };
}

/** Copia los vínculos a camadas al lote hijo, repartiendo lechones en proporción a las cabezas. */
async function copyCycleLinks(tx: DbTx, farmId: string, fromId: string, toId: string, share: number) {
  const links = await tx.batchCycleLink.findMany({ where: { batchId: fromId } });
  for (const l of links) {
    await tx.batchCycleLink.create({
      data: {
        farmId,
        batchId: toId,
        cycleId: l.cycleId,
        pigletCount: l.pigletCount != null ? Math.round(l.pigletCount * share) : null,
      },
    });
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
  assertInRange("Cantidad", data.initialQuantity, LIMITS.batchQuantity);
  assertInRange("Peso promedio de entrada (kg)", data.avgEntryWeightKg, LIMITS.batchAvgWeightKg);
  assertNotFuture("Fecha de ingreso", data.entryDate);
  await assertEnvironmentBelongsToFarm(farmId, data.environmentId);
  if (data.penId) await assertPenBelongsToFarm(farmId, data.penId);
  if (data.motherAnimalId) await assertAnimalBelongsToFarm(farmId, data.motherAnimalId);
  if (data.sourceBatchId) await assertBatchBelongsToFarm(farmId, data.sourceBatchId);

  // El aviso de zona libre no bloquea (la autorización la da SENASAG), pero queda en las notas del lote.
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { department: true } });
  const { entryDate, purchaseCostBob, quarantineDays, ...rest } = data;
  const external = data.origin === BatchOrigin.EXTERNAL;
  const quarantine = external && (await featureOn(farmId, "quarantine")) ? (quarantineDays ?? (await getProductionSettings(farmId)).quarantineDays) : 0;
  const quarantineUntil = quarantine > 0 ? new Date(new Date(entryDate ?? Date.now()).getTime() + quarantine * 86_400_000) : null;
  const warning =
    [
      external ? movementWarning(farm?.department, data.originDepartment) : null,
      quarantineUntil && quarantineUntil > new Date()
        ? `En cuarentena hasta el ${quarantineUntil.toISOString().slice(0, 10)}: mantenlo aislado`
        : null,
    ]
      .filter(Boolean)
      .join(". ") || null;
  if (purchaseCostBob != null && data.origin !== BatchOrigin.EXTERNAL) {
    throw new AppError(400, "El costo de compra solo aplica a lotes comprados (origen externo)", "INVALID_ORIGIN");
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const batch = await tx.animalBatch.create({
        data: {
          farmId,
          currentQuantity: data.initialQuantity,
          entryDate: entryDate ? new Date(entryDate) : new Date(),
          ...rest,
          quarantineUntil,
          notes: [rest.notes, warning].filter(Boolean).join(" — ") || null,
          // El precio de compra es el costo de origen del lote (se reparte por cabeza al vender).
          ...(purchaseCostBob
            ? { inheritedCost: { foodKg: 0, foodCostBob: 0, medicineUnits: 0, medicineCostBob: 0, expenseCostBob: 0, originCostBob: purchaseCostBob } }
            : {}),
        },
        include: batchInclude,
      });
      await logBatchActivity(tx, {
        farmId,
        batchId: batch.id,
        action: "CREATED",
        userId,
        details: { origin: batch.origin, quantity: batch.initialQuantity, penCode: batch.pen?.code, purchaseCostBob: purchaseCostBob ?? null },
      });
      if (data.penId) await occupyPen(tx, data.penId);
      return { ...batch, warning };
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
  assertInRange("Cantidad", data.quantity, LIMITS.batchQuantity);
  assertInRange("Peso promedio (kg)", data.avgWeightKg, LIMITS.weaningWeightKg);
  assertNotFuture("Fecha de destete", data.weaningDate);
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
    throw new AppError(404, "Ciclo reproductivo no encontrado en esta granja", "CYCLE_NOT_FOUND");
  }
  if (cycleToLink && data.motherAnimalId && cycleToLink.motherAnimalId !== data.motherAnimalId) {
    throw new AppError(400, "El ciclo indicado no es de esa madre", "CYCLE_MOTHER_MISMATCH");
  }
  if (cycleToLink && cycleToLink.status !== CycleStatus.LACTATING && cycleToLink.status !== CycleStatus.WEANED) {
    throw new AppError(409, "Solo se desteta un ciclo en lactancia", "CYCLE_NOT_LACTATING");
  }
  if (!cycleToLink && data.motherAnimalId) {
    cycleToLink = await findCycleForWeaningBatch(farmId, data.motherAnimalId);
  }

  if (cycleToLink?.status === CycleStatus.WEANED) {
    const remaining = await getCycleWeaningRemaining(cycleToLink.id, cycleToLink.weanedCount);
    if (quantity > remaining) {
      throw new AppError(
        400,
        remaining > 0
          ? `Solo quedan ${remaining} lechones sin lote en este destete`
          : "Este destete ya tiene todos sus lechones en lotes",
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
          data: { farmId, batchId: batch.id, cycleId: cycleToLink.id, pigletCount: quantity },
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
  assertInRange("Cantidad", data.currentQuantity, { min: 0, max: LIMITS.batchQuantity.max });
  assertInRange("Peso promedio (kg)", data.avgCurrentWeightKg, LIMITS.batchAvgWeightKg);
  const batch = await prisma.animalBatch.findFirst({ where: { id, farmId } });
  if (!batch) return null;
  if (batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, "El lote no está activo", "BATCH_NOT_ACTIVE");
  }
  if (data.currentQuantity !== undefined && data.currentQuantity !== batch.currentQuantity) {
    // La cantidad solo cambia por eventos con registro: mortalidad, venta, división o transferencia.
    throw new AppError(400, "La cantidad cambia registrando mortalidad, venta, división o transferencia", "QUANTITY_BY_EVENTS");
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

  const oldPenId = batch.penId;

  return prisma.$transaction(async (tx) => {
    const newCode = data.newCode ?? (await uniqueBatchCode(tx, farmId, `${batch.code}-T`));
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
        entryDate: new Date(),
        ...lineageOf(batch),
        notes: data.notes ?? null,
      },
      include: batchInclude,
    });
    // Todo el costo acumulado pasa al lote nuevo; el de origen queda cerrado sin cabezas.
    await transferBatchCost(tx, farmId, id, newBatch.id, batch.currentQuantity);
    await copyCycleLinks(tx, farmId, id, newBatch.id, 1);
    await tx.animalBatch.update({ where: { id }, data: { currentQuantity: 0, closedAt: new Date() } });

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
    throw new AppError(409, "El lote no está activo", "BATCH_NOT_ACTIVE");
  }
  if (data.status !== "CLOSED") {
    throw new AppError(400, "Para vender o transferir usa el pedido de venta o la transferencia", "USE_SALE_OR_TRANSFER");
  }
  if (batch.currentQuantity > 0 && (data.notes?.trim().length ?? 0) < 3) {
    throw new AppError(400, `El lote aún tiene ${batch.currentQuantity} cabezas: indica el motivo del cierre`, "CLOSE_REASON_REQUIRED");
  }

  const oldPenId = batch.penId;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.animalBatch.update({
      where: { id },
      data: {
        status: BatchStatus.CLOSED,
        notes: data.notes ?? batch.notes,
        closeReason: data.notes?.trim() || null,
        closedAt: new Date(),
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
    throw new AppError(400, "La cantidad a separar debe ser menor que la del lote", "INVALID_SPLIT_QUANTITY");
  }

  const targetEnvId = data.environmentId ?? batch.environmentId;
  await assertEnvironmentBelongsToFarm(farmId, targetEnvId);
  if (data.penId) await assertPenBelongsToFarm(farmId, data.penId);

  return prisma.$transaction(async (tx) => {
    const newCode = data.newCode ?? (await uniqueBatchCode(tx, farmId, `${batch.code}-S`));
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
        entryDate: new Date(),
        ...lineageOf(batch),
        notes: data.notes ?? null,
      },
      include: batchInclude,
    });
    // Costo proporcional a las cabezas separadas, calculado antes de descontarlas del origen.
    await transferBatchCost(tx, farmId, id, newBatch.id, data.quantity);
    await copyCycleLinks(tx, farmId, id, newBatch.id, data.quantity / batch.currentQuantity);
    const dec = await tx.animalBatch.updateMany({
      where: { id, status: BatchStatus.ACTIVE, currentQuantity: { gt: data.quantity } },
      data: { currentQuantity: { decrement: data.quantity } },
    });
    if (dec.count === 0) {
      throw new AppError(409, "El lote cambió mientras se dividía; vuelve a intentarlo", "BATCH_CHANGED");
    }
    const remaining = batch.currentQuantity - data.quantity;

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
      "Las bajas superan la cantidad del lote",
      "MORTALITY_EXCEEDS_QUANTITY",
    );
  }

  assertNotFuture("Baja", data.recordedAt);
  await assertRetroactiveAllowed(farmId, data.recordedAt, userId);

  const newQty = batch.currentQuantity - data.count;
  const oldPenId = batch.penId;
  const recordedAt = data.recordedAt ? new Date(data.recordedAt) : new Date();

  return prisma.$transaction(async (tx) => {
    const dec = await tx.animalBatch.updateMany({
      where: { id, status: BatchStatus.ACTIVE, currentQuantity: { gte: data.count } },
      data: { currentQuantity: { decrement: data.count } },
    });
    if (dec.count === 0) {
      throw new AppError(409, "El lote cambió mientras se registraba la baja; vuelve a intentarlo", "BATCH_CHANGED");
    }
    const updated = await tx.animalBatch.update({
      where: { id },
      data: newQty === 0 ? { status: BatchStatus.CLOSED, penId: null, closeReason: "Mortalidad total", closedAt: recordedAt } : {},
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
        cause: data.cause ?? null,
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
  if (batch.status !== BatchStatus.ACTIVE) {
    throw new AppError(409, "Batch is not active", "BATCH_NOT_ACTIVE");
  }

  const { recordedAt, quantity, ...rest } = data;
  assertInRange("Peso promedio (kg)", rest.avgWeightKg, LIMITS.batchAvgWeightKg);
  assertNotFuture("Pesaje", recordedAt);
  await assertRetroactiveAllowed(farmId, recordedAt, userId);
  const sampleSize = quantity ?? batch.currentQuantity;
  if (sampleSize > batch.currentQuantity) {
    throw new AppError(400, "Sample size exceeds batch quantity", "SAMPLE_EXCEEDS_QUANTITY");
  }

  return prisma.$transaction(async (tx) => {
    const record = await tx.batchWeightRecord.create({
      data: {
        farmId,
        batchId,
        userId: userId ?? null,
        recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
        quantity: sampleSize,
        ...rest,
      },
      include: { user: { select: { id: true, firstName: true, lastName: true } } },
    });

    await tx.animalBatch.update({
      where: { id: batchId },
      data: {
        avgCurrentWeightKg: data.avgWeightKg,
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
        quantity: sampleSize,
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
  since.setDate(since.getDate() - 180);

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
    },
    orderBy: { weaningDate: "asc" },
  });

  const assigned = await assignedPigletsByCycle(prisma, cycles.map((c) => c.id));
  return cycles
    .map(({ weanedCount, ...cycle }) => {
      const assignedCount = assigned.get(cycle.id) ?? 0;
      const remainingCount = Math.max(0, (weanedCount ?? 0) - assignedCount);
      return { ...cycle, weanedCount, assignedCount, remainingCount };
    })
    .filter((c) => c.remainingCount > 0);
}

// ─── helpers ──────────────────────────────────────────────────────────────────

/**
 * Lechones de cada camada que ya entraron a un lote de destete, sin importar si ese lote
 * se vendió, transfirió o cerró después (así no se puede destetar dos veces la misma camada).
 */
export async function assignedPigletsByCycle(db: DbTx | typeof prisma, cycleIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!cycleIds.length) return out;
  const batches = await db.animalBatch.findMany({
    where: {
      origin: BatchOrigin.WEANING,
      OR: [{ cycleId: { in: cycleIds } }, { cycleLinks: { some: { cycleId: { in: cycleIds } } } }],
    },
    select: { cycleId: true, initialQuantity: true, cycleLinks: { select: { cycleId: true, pigletCount: true } } },
  });
  for (const b of batches) {
    const links = b.cycleLinks.filter((l) => cycleIds.includes(l.cycleId));
    if (links.length) {
      const even = Math.round(b.initialQuantity / b.cycleLinks.length);
      for (const l of links) out.set(l.cycleId, (out.get(l.cycleId) ?? 0) + (l.pigletCount ?? even));
    } else if (b.cycleId) {
      out.set(b.cycleId, (out.get(b.cycleId) ?? 0) + b.initialQuantity);
    }
  }
  return out;
}

async function getCycleWeaningRemaining(cycleId: string, weanedCount: number | null): Promise<number> {
  if (weanedCount == null || weanedCount <= 0) return 0;
  const assigned = await assignedPigletsByCycle(prisma, [cycleId]);
  return Math.max(0, weanedCount - (assigned.get(cycleId) ?? 0));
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
