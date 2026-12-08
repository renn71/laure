import { prisma, BatchStatus, BatchWeightTier, Prisma, SalesOrderStatus } from "@greeet/database";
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
  /** Pedido que se está editando/confirmando: sus propias reservas no cuentan. */
  excludeOrderId?: string;
};

/**
 * Cabezas comprometidas por pedidos confirmados aún no despachados del todo, por lote.
 * Evita que dos pedidos se asignen las mismas cabezas.
 */
export async function reservedHeadsByBatch(farmId: string, excludeOrderId?: string): Promise<Map<string, number>> {
  const lines = await prisma.salesOrderLine.findMany({
    where: {
      salesOrder: {
        farmId,
        status: { in: [SalesOrderStatus.CONFIRMED, SalesOrderStatus.PARTIALLY_DISPATCHED] },
        ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}),
      },
    },
    select: { salesOrderId: true, batchId: true, plannedHeadCount: true },
  });
  if (!lines.length) return new Map();
  const orderIds = [...new Set(lines.map((l) => l.salesOrderId))];
  const dispatched = await prisma.saleExecutionLine.groupBy({
    by: ["batchId", "saleExecutionId"],
    where: { saleExecution: { salesOrderId: { in: orderIds } } },
    _sum: { headCount: true },
  });
  const execs = await prisma.saleExecution.findMany({
    where: { salesOrderId: { in: orderIds } },
    select: { id: true, salesOrderId: true },
  });
  const orderOfExec = new Map(execs.map((e) => [e.id, e.salesOrderId]));
  const sent = new Map<string, number>();
  for (const d of dispatched) {
    const k = `${orderOfExec.get(d.saleExecutionId)}:${d.batchId}`;
    sent.set(k, (sent.get(k) ?? 0) + (d._sum.headCount ?? 0));
  }
  const planned = new Map<string, number>();
  for (const l of lines) {
    const k = `${l.salesOrderId}:${l.batchId}`;
    planned.set(k, (planned.get(k) ?? 0) + l.plannedHeadCount);
  }
  const reserved = new Map<string, number>();
  for (const [k, qty] of planned) {
    const pending = Math.max(0, qty - (sent.get(k) ?? 0));
    if (pending === 0) continue;
    const batchId = k.split(":")[1];
    reserved.set(batchId, (reserved.get(batchId) ?? 0) + pending);
  }
  return reserved;
}

/** Une líneas manuales repetidas del mismo lote. */
export function mergeManualLines(lines: { batchId: string; plannedHeadCount: number }[]) {
  const m = new Map<string, number>();
  for (const l of lines) m.set(l.batchId, (m.get(l.batchId) ?? 0) + l.plannedHeadCount);
  return [...m].map(([batchId, plannedHeadCount]) => ({ batchId, plannedHeadCount }));
}

export async function allocateHeads(
  farmId: string,
  environmentId: string,
  headCount: number,
  options: AllocateOptions = {},
): Promise<AllocationLine[]> {
  const reserved = await reservedHeadsByBatch(farmId, options.excludeOrderId);
  if (options.manualLines?.length) {
    return allocateManual(farmId, environmentId, mergeManualLines(options.manualLines), reserved);
  }
  return allocateFifo(farmId, environmentId, headCount, options, reserved);
}

export async function countAvailableHeads(
  farmId: string,
  environmentId: string,
  options: Pick<AllocateOptions, "weightTier" | "minAvgWeightKg" | "excludeOrderId"> = {},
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
  const [batches, reserved] = await Promise.all([
    prisma.animalBatch.findMany({ where, select: { id: true, currentQuantity: true } }),
    reservedHeadsByBatch(farmId, options.excludeOrderId),
  ]);
  return batches.reduce((s, b) => s + Math.max(0, b.currentQuantity - (reserved.get(b.id) ?? 0)), 0);
}

async function allocateFifo(
  farmId: string,
  environmentId: string,
  headCount: number,
  options: Pick<AllocateOptions, "weightTier" | "minAvgWeightKg" | "allowPartial">,
  reserved: Map<string, number>,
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
    const free = batch.currentQuantity - (reserved.get(batch.id) ?? 0);
    if (free <= 0) continue;
    const take = Math.min(free, remaining);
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
      `No hay cabezas libres suficientes en el ambiente (${headCount - remaining} disponibles, ${headCount} pedidas; las reservadas por otros pedidos no cuentan)`,
      "INSUFFICIENT_HEADS",
    );
  }

  return lines;
}

async function allocateManual(
  farmId: string,
  environmentId: string,
  manualLines: { batchId: string; plannedHeadCount: number }[],
  reserved: Map<string, number>,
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
      throw new AppError(400, "Uno de los lotes no existe o no está activo en el ambiente", "INVALID_BATCH");
    }
    const free = batch.currentQuantity - (reserved.get(batch.id) ?? 0);
    if (line.plannedHeadCount > free) {
      throw new AppError(
        400,
        `Lote ${batch.code}: pediste ${line.plannedHeadCount} pero solo hay ${Math.max(0, free)} libres`,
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
