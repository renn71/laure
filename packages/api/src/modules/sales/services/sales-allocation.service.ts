import { prisma, BatchStatus, BatchWeightTier, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";

export type AllocationLine = {
  batchId: string;
  batchCode: string;
  plannedHeadCount: number;
  currentQuantity: number;
  avgWeightKg: number | null;
};

type AllocateOptions = {
  weightTier?: BatchWeightTier;
  minAvgWeightKg?: number;
  manualLines?: { batchId: string; plannedHeadCount: number }[];
  /** When true, FIFO returns partial lines instead of 400 (cost preview only). */
  allowPartial?: boolean;
};

export async function allocateHeads(
  farmId: string,
  environmentId: string,
  headCount: number,
  options: AllocateOptions = {},
): Promise<AllocationLine[]> {
  if (options.manualLines?.length) {
    return allocateManual(farmId, environmentId, options.manualLines);
  }
  return allocateFifo(farmId, environmentId, headCount, options);
}

export async function countAvailableHeads(
  farmId: string,
  environmentId: string,
  options: Pick<AllocateOptions, "weightTier" | "minAvgWeightKg"> = {},
): Promise<number> {
  const where: Prisma.AnimalBatchWhereInput = {
    farmId,
    environmentId,
    status: BatchStatus.ACTIVE,
    currentQuantity: { gt: 0 },
  };
  if (options.weightTier) where.weightTier = options.weightTier;
  if (options.minAvgWeightKg != null) {
    where.avgCurrentWeightKg = { gte: options.minAvgWeightKg };
  }
  const agg = await prisma.animalBatch.aggregate({
    where,
    _sum: { currentQuantity: true },
  });
  return agg._sum.currentQuantity ?? 0;
}

async function allocateFifo(
  farmId: string,
  environmentId: string,
  headCount: number,
  options: Pick<AllocateOptions, "weightTier" | "minAvgWeightKg" | "allowPartial">,
): Promise<AllocationLine[]> {
  const where: Prisma.AnimalBatchWhereInput = {
    farmId,
    environmentId,
    status: BatchStatus.ACTIVE,
    currentQuantity: { gt: 0 },
  };
  if (options.weightTier) where.weightTier = options.weightTier;
  if (options.minAvgWeightKg != null) {
    where.avgCurrentWeightKg = { gte: options.minAvgWeightKg };
  }

  const batches = await prisma.animalBatch.findMany({
    where,
    orderBy: { entryDate: "asc" },
    select: {
      id: true,
      code: true,
      currentQuantity: true,
      avgCurrentWeightKg: true,
      avgEntryWeightKg: true,
    },
  });

  let remaining = headCount;
  const lines: AllocationLine[] = [];

  for (const batch of batches) {
    if (remaining <= 0) break;
    const take = Math.min(batch.currentQuantity, remaining);
    lines.push({
      batchId: batch.id,
      batchCode: batch.code,
      plannedHeadCount: take,
      currentQuantity: batch.currentQuantity,
      avgWeightKg: batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg,
    });
    remaining -= take;
  }

  if (remaining > 0 && !options.allowPartial) {
    throw new AppError(
      400,
      `Not enough active heads in environment (${headCount - remaining} available, ${headCount} requested)`,
      "INSUFFICIENT_HEADS",
    );
  }

  return lines;
}

async function allocateManual(
  farmId: string,
  environmentId: string,
  manualLines: { batchId: string; plannedHeadCount: number }[],
): Promise<AllocationLine[]> {
  const lines: AllocationLine[] = [];
  let total = 0;

  for (const line of manualLines) {
    const batch = await prisma.animalBatch.findFirst({
      where: { id: line.batchId, farmId, environmentId, status: BatchStatus.ACTIVE },
      select: {
        id: true,
        code: true,
        currentQuantity: true,
        avgCurrentWeightKg: true,
        avgEntryWeightKg: true,
      },
    });
    if (!batch) {
      throw new AppError(400, `Batch ${line.batchId} not found or not active in environment`, "INVALID_BATCH");
    }
    if (line.plannedHeadCount > batch.currentQuantity) {
      throw new AppError(
        400,
        `Batch ${batch.code}: requested ${line.plannedHeadCount} but only ${batch.currentQuantity} available`,
        "INSUFFICIENT_BATCH_HEADS",
      );
    }
    total += line.plannedHeadCount;
    lines.push({
      batchId: batch.id,
      batchCode: batch.code,
      plannedHeadCount: line.plannedHeadCount,
      currentQuantity: batch.currentQuantity,
      avgWeightKg: batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg,
    });
  }

  return lines;
}

export function sumAllocationHeads(lines: AllocationLine[]): number {
  return lines.reduce((s, l) => s + l.plannedHeadCount, 0);
}
