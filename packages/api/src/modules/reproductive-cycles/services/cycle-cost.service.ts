import { prisma, MovementType } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { avgUnitCostForItem } from "../../sales/services/sales-cost.service.js";
import { consumptionCostSelect, costOfConsumptions } from "../../../lib/food-cost.js";

export type CycleCost = {
  cycleId: string;
  cycleNumber: number;
  motherEarTag: string;
  /** Alimento consumido por la madre durante el ciclo (kg y Bs). */
  foodKg: number;
  foodCostBob: number;
  /** Tratamientos aplicados a la madre durante el ciclo. */
  medicineCostBob: number;
  totalCostBob: number;
  weanedCount: number | null;
  avgWeaningWeightKg: number | null;
  /** Costo de producir cada lechón destetado. */
  costPerWeanedBob: number | null;
  /** Costo por kg de lechón destetado (destetados × peso medio al destete). */
  costPerKgWeanedBob: number | null;
  missingUnitCosts: boolean;
};

/**
 * Cuánto costó producir la camada: lo que comió y lo que se le aplicó a la madre durante el ciclo.
 * Se divide entre los lechones destetados para obtener el costo de cada uno, que luego pasa al lote
 * como costo de origen (así el margen del lote incluye el costo de la cría).
 */
export async function getCycleCost(farmId: string, cycleId: string): Promise<CycleCost> {
  const cycle = await prisma.reproductiveCycle.findFirst({
    where: { id: cycleId, farmId },
    select: {
      id: true,
      cycleNumber: true,
      weanedCount: true,
      avgWeaningWeightKg: true,
      mother: { select: { earTag: true } },
    },
  });
  if (!cycle) throw new AppError(404, "Ciclo no encontrado", "CYCLE_NOT_FOUND");

  let missingUnitCosts = false;

  const consumptions = await prisma.foodConsumption.findMany({ where: { farmId, cycleId }, select: consumptionCostSelect });
  const { foodKg, foodCostBob, missing } = await costOfConsumptions(farmId, consumptions);
  if (missing) missingUnitCosts = true;

  const movements = await prisma.inventoryMovement.findMany({
    where: {
      farmId,
      cycleId,
      voidedAt: null,
      type: { in: [MovementType.ANIMAL_TREATMENT, MovementType.BATCH_TREATMENT] },
    },
    select: { quantity: true, unitCostBob: true, itemId: true },
  });
  let medicineCostBob = 0;
  for (const m of movements) {
    const unit = m.unitCostBob != null ? Number(m.unitCostBob) : await avgUnitCostForItem(m.itemId);
    if (unit == null) missingUnitCosts = true;
    else medicineCostBob += m.quantity * unit;
  }

  const totalCostBob = foodCostBob + medicineCostBob;
  const weaned = cycle.weanedCount;
  const kg = weaned && cycle.avgWeaningWeightKg ? weaned * cycle.avgWeaningWeightKg : null;

  return {
    cycleId: cycle.id,
    cycleNumber: cycle.cycleNumber,
    motherEarTag: cycle.mother.earTag,
    foodKg,
    foodCostBob,
    medicineCostBob,
    totalCostBob,
    weanedCount: weaned,
    avgWeaningWeightKg: cycle.avgWeaningWeightKg,
    costPerWeanedBob: weaned && weaned > 0 ? totalCostBob / weaned : null,
    costPerKgWeanedBob: kg && kg > 0 ? totalCostBob / kg : null,
    missingUnitCosts,
  };
}
