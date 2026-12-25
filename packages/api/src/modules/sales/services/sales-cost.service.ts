import { prisma, MovementType, Prisma } from "@greeet/database";
import type { AllocationLine } from "./sales-allocation.service.js";
import { getCycleCost } from "../../reproductive-cycles/services/cycle-cost.service.js";
import { AppError } from "../../../core/errors.js";
import { consumptionCostSelect, costOfConsumptions } from "../../../lib/food-cost.js";

export type BatchCostBreakdown = {
  batchId: string;
  batchCode: string;
  headCount: number;
  avgWeightKg: number | null;
  foodKg: number;
  foodCostBob: number;
  medicineUnits: number;
  medicineCostBob: number;
  expenseCostBob: number;
  /** Costo de la cría: lo que costó la madre en su ciclo, repartido entre los lechones destetados de este lote. */
  originCostBob: number;
  totalCostBob: number;
  costPerHeadBob: number | null;
  costPerKgBob: number | null;
  missingUnitCosts: boolean;
};

export type CostReferenceResult = {
  lines: BatchCostBreakdown[];
  totals: {
    headCount: number;
    foodCostBob: number;
    medicineCostBob: number;
    expenseCostBob: number;
    originCostBob: number;
    totalCostBob: number;
    costPerHeadBob: number | null;
    costPerKgBob: number | null;
    estimatedWeightKg: number | null;
    missingUnitCosts: boolean;
  };
  marginPreview: {
    pricePerKgBob: number | null;
    estimatedRevenueBob: number | null;
    estimatedMarginBob: number | null;
    marginPerHeadBob: number | null;
  } | null;
  allocationWarning?: {
    requestedHeadCount: number;
    availableHeadCount: number;
    shortfallHeadCount: number;
  } | null;
};

type Db = Prisma.TransactionClient | typeof prisma;

export async function avgUnitCostForItem(itemId: string, db: Db = prisma): Promise<number | null> {
  const entries = await db.inventoryMovement.findMany({
    where: { itemId, type: MovementType.ENTRY, voidedAt: null, unitCostBob: { not: null } },
    select: { unitCostBob: true, quantity: true },
    orderBy: { recordedAt: "desc" },
    take: 20,
  });
  if (entries.length === 0) return null;
  const total = entries.reduce((s, e) => s + Number(e.unitCostBob ?? 0) * e.quantity, 0);
  const qty = entries.reduce((s, e) => s + e.quantity, 0);
  return qty > 0 ? total / qty : null;
}

/** Componentes del costo de un lote. Se guardan tal cual en `AnimalBatch.inheritedCost`. */
export type CostParts = {
  foodKg: number;
  foodCostBob: number;
  medicineUnits: number;
  medicineCostBob: number;
  expenseCostBob: number;
  originCostBob: number;
};

const ZERO: CostParts = { foodKg: 0, foodCostBob: 0, medicineUnits: 0, medicineCostBob: 0, expenseCostBob: 0, originCostBob: 0 };

function addParts(a: CostParts, b: CostParts): CostParts {
  return {
    foodKg: a.foodKg + b.foodKg,
    foodCostBob: a.foodCostBob + b.foodCostBob,
    medicineUnits: a.medicineUnits + b.medicineUnits,
    medicineCostBob: a.medicineCostBob + b.medicineCostBob,
    expenseCostBob: a.expenseCostBob + b.expenseCostBob,
    originCostBob: a.originCostBob + b.originCostBob,
  };
}

function scaleParts(a: CostParts, k: number): CostParts {
  return {
    foodKg: a.foodKg * k,
    foodCostBob: a.foodCostBob * k,
    medicineUnits: a.medicineUnits * k,
    medicineCostBob: a.medicineCostBob * k,
    expenseCostBob: a.expenseCostBob * k,
    originCostBob: a.originCostBob * k,
  };
}

const moneyOf = (p: CostParts) => p.foodCostBob + p.medicineCostBob + p.expenseCostBob + p.originCostBob;

function partsFromJson(v: unknown): CostParts | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const n = (k: keyof CostParts) => (typeof o[k] === "number" ? (o[k] as number) : 0);
  return {
    foodKg: n("foodKg"),
    foodCostBob: n("foodCostBob"),
    medicineUnits: n("medicineUnits"),
    medicineCostBob: n("medicineCostBob"),
    expenseCostBob: n("expenseCostBob"),
    originCostBob: n("originCostBob"),
  };
}

type PoolBatch = {
  id: string;
  penId: string | null;
  cycleId: string | null;
  initialQuantity: number;
  entryDate: Date;
  closedAt: Date | null;
  sourceBatchId: string | null;
};

/**
 * Costos propios del lote (sin lo heredado): alimento, medicina, gastos directos y costo de la cría.
 * El alimento cargado a la jaula sin lote solo cuenta mientras el lote estuvo en ella.
 */
async function ownCosts(db: Db, farmId: string, batch: PoolBatch): Promise<{ parts: CostParts; missing: boolean }> {
  let missing = false;
  const until = batch.closedAt ?? new Date();
  const consumptions = await db.foodConsumption.findMany({
    where: {
      farmId,
      OR: [
        { batchId: batch.id },
        ...(batch.penId ? [{ penId: batch.penId, batchId: null, recordedAt: { gte: batch.entryDate, lte: until } }] : []),
      ],
    },
    select: consumptionCostSelect,
  });
  const food = await costOfConsumptions(farmId, consumptions);
  if (food.missing) missing = true;

  const medicineMovements = await db.inventoryMovement.findMany({
    where: { farmId, batchId: batch.id, voidedAt: null, type: { in: [MovementType.ANIMAL_TREATMENT, MovementType.BATCH_TREATMENT] } },
    select: { quantity: true, unitCostBob: true, itemId: true },
  });
  let medicineUnits = 0;
  let medicineCostBob = 0;
  const avgCache = new Map<string, number | null>();
  for (const mov of medicineMovements) {
    medicineUnits += mov.quantity;
    let unitCost: number | null = mov.unitCostBob != null ? Number(mov.unitCostBob) : null;
    if (unitCost == null) {
      if (!avgCache.has(mov.itemId)) avgCache.set(mov.itemId, await avgUnitCostForItem(mov.itemId, db));
      unitCost = avgCache.get(mov.itemId) ?? null;
    }
    if (unitCost != null) medicineCostBob += mov.quantity * unitCost;
    else missing = true;
  }

  // Gastos directos cargados al lote (mano de obra, servicios, etc.) — Finanzas → Gastos.
  const expenses = await db.expense.aggregate({ where: { farmId, batchId: batch.id }, _sum: { amountBob: true } });
  const expenseCostBob = Number(expenses._sum.amountBob ?? 0);

  // Costo de la cría (madre): solo en lotes de destete, que no heredan de otro lote.
  let originCostBob = 0;
  if (!batch.sourceBatchId) {
    const links = await db.batchCycleLink.findMany({ where: { batchId: batch.id }, select: { cycleId: true, pigletCount: true } });
    const cycles =
      links.length > 0
        ? links.map((l) => ({ cycleId: l.cycleId, pigletCount: l.pigletCount ?? batch.initialQuantity / links.length }))
        : batch.cycleId
          ? [{ cycleId: batch.cycleId, pigletCount: batch.initialQuantity }]
          : [];
    for (const l of cycles) {
      const cycleCost = await getCycleCost(farmId, l.cycleId);
      if (cycleCost.missingUnitCosts) missing = true;
      const weaned = cycleCost.weanedCount ?? 0;
      if (weaned > 0) originCostBob += cycleCost.totalCostBob * Math.min(l.pigletCount / weaned, 1);
    }
  }

  return {
    parts: { foodKg: food.foodKg, foodCostBob: food.foodCostBob, medicineUnits, medicineCostBob, expenseCostBob, originCostBob },
    missing,
  };
}

/**
 * Costo acumulado del lote = heredado del lote de origen + propio. Para lotes antiguos (sin `inheritedCost`)
 * se suma la cadena de origen completa, como antes.
 */
async function batchPool(db: Db, farmId: string, batchId: string, depth = 0): Promise<{ parts: CostParts; missing: boolean }> {
  const batch = await db.animalBatch.findFirst({
    where: { id: batchId, farmId },
    select: {
      id: true,
      penId: true,
      cycleId: true,
      initialQuantity: true,
      entryDate: true,
      closedAt: true,
      sourceBatchId: true,
      inheritedCost: true,
    },
  });
  if (!batch) return { parts: ZERO, missing: false };
  const own = await ownCosts(db, farmId, batch);
  let inherited = partsFromJson(batch.inheritedCost);
  let missing = own.missing;
  if (!inherited && batch.sourceBatchId && depth < 20) {
    const legacy = await batchPool(db, farmId, batch.sourceBatchId, depth + 1);
    inherited = legacy.parts;
    if (legacy.missing) missing = true;
  }
  return { parts: addParts(inherited ?? ZERO, own.parts), missing };
}

/**
 * Parte del costo del lote que corresponde a `headCount` cabezas, por costo promedio: lo que aún no se asignó
 * (a ventas o lotes derivados) se reparte entre las cabezas vivas. Así una venta en partes suma el 100 % y la
 * mortalidad la absorben los que quedan.
 */
export async function computeBatchCosts(
  farmId: string,
  batchId: string,
  headCount?: number,
  db: Db = prisma,
): Promise<BatchCostBreakdown & { parts: CostParts }> {
  const batch = await db.animalBatch.findFirst({
    where: { id: batchId, farmId },
    select: { id: true, code: true, currentQuantity: true, avgCurrentWeightKg: true, avgEntryWeightKg: true, allocatedCostBob: true },
  });
  if (!batch) throw new AppError(404, "Lote no encontrado", "BATCH_NOT_FOUND");

  const heads = headCount ?? batch.currentQuantity;
  const pool = await batchPool(db, farmId, batchId);
  const poolMoney = moneyOf(pool.parts);
  const remaining = Math.max(poolMoney - Number(batch.allocatedCostBob), 0);
  const share = batch.currentQuantity > 0 ? Math.min(heads / batch.currentQuantity, 1) : 0;
  // Los componentes (kg, unidades) se reparten en la misma proporción que el dinero pendiente.
  const k = poolMoney > 0 ? (remaining * share) / poolMoney : share;
  const parts = scaleParts(pool.parts, k);
  const allocatedCost = moneyOf(parts);
  const avgWeight = batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg;

  return {
    batchId: batch.id,
    batchCode: batch.code,
    headCount: heads,
    avgWeightKg: avgWeight,
    foodKg: parts.foodKg,
    foodCostBob: parts.foodCostBob,
    medicineUnits: parts.medicineUnits,
    medicineCostBob: parts.medicineCostBob,
    expenseCostBob: parts.expenseCostBob,
    originCostBob: parts.originCostBob,
    totalCostBob: allocatedCost,
    costPerHeadBob: heads > 0 ? allocatedCost / heads : null,
    costPerKgBob: avgWeight && heads > 0 ? allocatedCost / (avgWeight * heads) : null,
    missingUnitCosts: pool.missing,
    parts,
  };
}

/**
 * Costo acumulado de todo el lote (heredado + propio), sin descontar lo ya asignado. Para rendimiento del lote.
 */
export async function batchLifetimeCost(farmId: string, batchId: string): Promise<{ parts: CostParts; totalCostBob: number; missing: boolean }> {
  const pool = await batchPool(prisma, farmId, batchId);
  return { parts: pool.parts, totalCostBob: moneyOf(pool.parts), missing: pool.missing };
}

/**
 * Traslado o división: pasa al lote nuevo la parte del costo de las cabezas que se mueven y la marca como
 * asignada en el origen. Llamar dentro de la transacción, ANTES de descontar las cabezas del origen.
 */
export async function transferBatchCost(
  tx: Prisma.TransactionClient,
  farmId: string,
  fromBatchId: string,
  toBatchId: string,
  heads: number,
): Promise<void> {
  const c = await computeBatchCosts(farmId, fromBatchId, heads, tx);
  await tx.animalBatch.update({ where: { id: fromBatchId }, data: { allocatedCostBob: { increment: c.totalCostBob } } });
  await tx.animalBatch.update({ where: { id: toBatchId }, data: { inheritedCost: c.parts } });
}

export async function buildCostReference(
  farmId: string,
  allocationLines: AllocationLine[],
  pricePerKgBob?: number,
  plannedAvgWeightKg?: number,
): Promise<CostReferenceResult> {
  const lineCosts: BatchCostBreakdown[] = [];
  for (const line of allocationLines) {
    const { parts: _parts, ...cost } = await computeBatchCosts(farmId, line.batchId, line.plannedHeadCount);
    lineCosts.push(cost);
  }

  const headCount = lineCosts.reduce((s, l) => s + l.headCount, 0);
  const foodCostBob = lineCosts.reduce((s, l) => s + l.foodCostBob, 0);
  const medicineCostBob = lineCosts.reduce((s, l) => s + l.medicineCostBob, 0);
  const expenseCostBob = lineCosts.reduce((s, l) => s + l.expenseCostBob, 0);
  const originCostBob = lineCosts.reduce((s, l) => s + l.originCostBob, 0);
  const totalCostBob = foodCostBob + medicineCostBob + expenseCostBob + originCostBob;
  const missingUnitCosts = lineCosts.some((l) => l.missingUnitCosts);

  let estimatedWeightKg: number | null = null;
  if (plannedAvgWeightKg != null) {
    estimatedWeightKg = plannedAvgWeightKg * headCount;
  } else {
    const weights = allocationLines
      .map((l) => (l.avgWeightKg != null ? l.avgWeightKg * l.plannedHeadCount : 0))
      .filter((w) => w > 0);
    if (weights.length > 0) {
      estimatedWeightKg = weights.reduce((a, b) => a + b, 0);
    }
  }

  const marginPreview = pricePerKgBob != null && estimatedWeightKg != null
    ? {
        pricePerKgBob,
        estimatedRevenueBob: pricePerKgBob * estimatedWeightKg,
        estimatedMarginBob: pricePerKgBob * estimatedWeightKg - totalCostBob,
        marginPerHeadBob: headCount > 0 ? (pricePerKgBob * estimatedWeightKg - totalCostBob) / headCount : null,
      }
    : null;

  return {
    lines: lineCosts,
    totals: {
      headCount,
      foodCostBob,
      medicineCostBob,
      expenseCostBob,
      originCostBob,
      totalCostBob,
      costPerHeadBob: headCount > 0 ? totalCostBob / headCount : null,
      costPerKgBob: estimatedWeightKg && estimatedWeightKg > 0 ? totalCostBob / estimatedWeightKg : null,
      estimatedWeightKg,
      missingUnitCosts,
    },
    marginPreview,
  };
}

/**
 * Congela el costo y el margen de una línea de venta y marca ese costo como asignado en el lote.
 * Usa el cliente de la transacción: ve las cabezas y el costo asignado previos a esta venta.
 * Llamar ANTES de descontar las cabezas vendidas del lote.
 */
export async function createBatchCostSnapshot(
  farmId: string,
  batchId: string,
  headCount: number,
  saleExecutionLineId: string,
  revenueBob: number,
  tx: Prisma.TransactionClient,
) {
  const costs = await computeBatchCosts(farmId, batchId, headCount, tx);
  const marginBob = revenueBob - costs.totalCostBob;
  const avgWeight = costs.avgWeightKg;
  await tx.animalBatch.update({ where: { id: batchId }, data: { allocatedCostBob: { increment: costs.totalCostBob } } });

  return tx.batchCostSnapshot.create({
    data: {
      farmId,
      batchId,
      saleExecutionLineId,
      foodCostBob: costs.foodCostBob,
      medicineCostBob: costs.medicineCostBob,
      foodKg: costs.foodKg,
      medicineUnits: costs.medicineUnits,
      expenseCostBob: costs.expenseCostBob,
      originCostBob: costs.originCostBob,
      totalCostBob: costs.totalCostBob,
      revenueBob,
      marginBob,
      marginPerHeadBob: headCount > 0 ? marginBob / headCount : null,
      marginPerKgBob: avgWeight && headCount > 0 ? marginBob / (avgWeight * headCount) : null,
    },
  });
}
