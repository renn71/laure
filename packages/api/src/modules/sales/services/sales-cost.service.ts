import { prisma, InventoryCategory, MovementType, Prisma } from "@greeet/database";
import type { AllocationLine } from "./sales-allocation.service.js";

export type BatchCostBreakdown = {
  batchId: string;
  batchCode: string;
  headCount: number;
  avgWeightKg: number | null;
  foodKg: number;
  foodCostBob: number;
  medicineUnits: number;
  medicineCostBob: number;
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

async function avgUnitCostForItem(itemId: string): Promise<number | null> {
  const entries = await prisma.inventoryMovement.findMany({
    where: { itemId, type: MovementType.ENTRY, unitCostBob: { not: null } },
    select: { unitCostBob: true, quantity: true },
    orderBy: { recordedAt: "desc" },
    take: 20,
  });
  if (entries.length === 0) return null;
  const total = entries.reduce((s, e) => s + (e.unitCostBob ?? 0) * e.quantity, 0);
  const qty = entries.reduce((s, e) => s + e.quantity, 0);
  return qty > 0 ? total / qty : null;
}

async function avgFoodCostPerKg(farmId: string): Promise<number | null> {
  const foodItems = await prisma.inventoryItem.findMany({
    where: { farmId, category: InventoryCategory.FOOD },
    select: { id: true },
  });
  const costs: number[] = [];
  for (const item of foodItems) {
    const c = await avgUnitCostForItem(item.id);
    if (c != null) costs.push(c);
  }
  if (costs.length === 0) return null;
  return costs.reduce((a, b) => a + b, 0) / costs.length;
}

export async function computeBatchCosts(
  farmId: string,
  batchId: string,
  headCount?: number,
): Promise<BatchCostBreakdown> {
  const batch = await prisma.animalBatch.findFirst({
    where: { id: batchId, farmId },
    select: { id: true, code: true, currentQuantity: true, avgCurrentWeightKg: true, avgEntryWeightKg: true, penId: true },
  });
  if (!batch) throw new Error("Batch not found");

  const heads = headCount ?? batch.currentQuantity;
  let missingUnitCosts = false;

  const foodConsumptions = await prisma.foodConsumption.findMany({
    where: {
      farmId,
      OR: [{ batchId }, ...(batch.penId ? [{ penId: batch.penId, batchId: null }] : [])],
    },
    select: { quantityKg: true, bag: { select: { itemId: true, weightKg: true } } },
  });

  const foodKg = foodConsumptions.reduce((s, c) => s + c.quantityKg, 0);
  let foodCostBob = 0;
  const foodCostPerKg = await avgFoodCostPerKg(farmId);
  if (foodCostPerKg != null) {
    foodCostBob = foodKg * foodCostPerKg;
  } else {
    missingUnitCosts = true;
  }

  const medicineMovements = await prisma.inventoryMovement.findMany({
    where: {
      farmId,
      batchId,
      type: { in: [MovementType.ANIMAL_TREATMENT, MovementType.BATCH_TREATMENT] },
    },
    select: { quantity: true, unitCostBob: true, itemId: true },
  });

  let medicineUnits = 0;
  let medicineCostBob = 0;
  for (const mov of medicineMovements) {
    medicineUnits += mov.quantity;
    const unitCost = mov.unitCostBob ?? (await avgUnitCostForItem(mov.itemId));
    if (unitCost != null) {
      medicineCostBob += mov.quantity * unitCost;
    } else {
      missingUnitCosts = true;
    }
  }

  const totalCostBob = foodCostBob + medicineCostBob;
  const avgWeight = batch.avgCurrentWeightKg ?? batch.avgEntryWeightKg;
  const ratio = batch.currentQuantity > 0 ? heads / batch.currentQuantity : 1;
  const allocatedCost = totalCostBob * ratio;

  return {
    batchId: batch.id,
    batchCode: batch.code,
    headCount: heads,
    avgWeightKg: avgWeight,
    foodKg: foodKg * ratio,
    foodCostBob: foodCostBob * ratio,
    medicineUnits: medicineUnits * ratio,
    medicineCostBob: medicineCostBob * ratio,
    totalCostBob: allocatedCost,
    costPerHeadBob: heads > 0 ? allocatedCost / heads : null,
    costPerKgBob: avgWeight && heads > 0 ? allocatedCost / (avgWeight * heads) : null,
    missingUnitCosts,
  };
}

export async function buildCostReference(
  farmId: string,
  allocationLines: AllocationLine[],
  pricePerKgBob?: number,
  plannedAvgWeightKg?: number,
): Promise<CostReferenceResult> {
  const lineCosts: BatchCostBreakdown[] = [];
  for (const line of allocationLines) {
    lineCosts.push(await computeBatchCosts(farmId, line.batchId, line.plannedHeadCount));
  }

  const headCount = lineCosts.reduce((s, l) => s + l.headCount, 0);
  const foodCostBob = lineCosts.reduce((s, l) => s + l.foodCostBob, 0);
  const medicineCostBob = lineCosts.reduce((s, l) => s + l.medicineCostBob, 0);
  const totalCostBob = foodCostBob + medicineCostBob;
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
      totalCostBob,
      costPerHeadBob: headCount > 0 ? totalCostBob / headCount : null,
      costPerKgBob: estimatedWeightKg && estimatedWeightKg > 0 ? totalCostBob / estimatedWeightKg : null,
      estimatedWeightKg,
      missingUnitCosts,
    },
    marginPreview,
  };
}

export async function createBatchCostSnapshot(
  farmId: string,
  batchId: string,
  headCount: number,
  saleExecutionLineId: string,
  revenueBob: number,
  tx: Prisma.TransactionClient = prisma,
) {
  const costs = await computeBatchCosts(farmId, batchId, headCount);
  const marginBob = revenueBob - costs.totalCostBob;
  const avgWeight = costs.avgWeightKg;

  return tx.batchCostSnapshot.create({
    data: {
      farmId,
      batchId,
      saleExecutionLineId,
      foodCostBob: costs.foodCostBob,
      medicineCostBob: costs.medicineCostBob,
      foodKg: costs.foodKg,
      medicineUnits: costs.medicineUnits,
      revenueBob,
      marginBob,
      marginPerHeadBob: headCount > 0 ? marginBob / headCount : null,
      marginPerKgBob: avgWeight && headCount > 0 ? marginBob / (avgWeight * headCount) : null,
    },
  });
}
