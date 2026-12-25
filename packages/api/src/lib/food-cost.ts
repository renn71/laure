import { prisma, MovementType } from "@greeet/database";
import { kgPerUnit } from "./food-units.js";

export { kgPerUnit };

/** Costo unitario promedio ponderado por cantidad de las últimas entradas con costo (Bs por unidad del insumo). */
export async function avgUnitCostByItem(farmId: string, itemIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (itemIds.length === 0) return out;
  const entries = await prisma.inventoryMovement.findMany({
    where: { farmId, itemId: { in: itemIds }, type: MovementType.ENTRY, voidedAt: null, unitCostBob: { not: null }, quantity: { gt: 0 } },
    select: { itemId: true, unitCostBob: true, quantity: true },
    orderBy: { recordedAt: "desc" },
  });
  const acc = new Map<string, { cost: number; qty: number; n: number }>();
  for (const e of entries) {
    const a = acc.get(e.itemId) ?? { cost: 0, qty: 0, n: 0 };
    if (a.n >= 20) continue; // solo las 20 entradas más recientes de cada insumo
    a.cost += Number(e.unitCostBob ?? 0) * e.quantity;
    a.qty += e.quantity;
    a.n += 1;
    acc.set(e.itemId, a);
  }
  for (const [id, a] of acc) if (a.qty > 0) out.set(id, a.cost / a.qty);
  return out;
}

export type ConsumptionForCost = { quantityKg: number; bag: { itemId: string; weightKg: number; item: { unit: string } } };

/**
 * Costo en Bs de una lista de consumos de alimento, convirtiendo el costo por unidad del insumo a costo por kg
 * con el peso de cada bolsa. `missing` = hubo consumos sin costo conocido.
 */
export async function costOfConsumptions(
  farmId: string,
  consumptions: ConsumptionForCost[],
): Promise<{ foodKg: number; foodCostBob: number; missing: boolean }> {
  const unitCosts = await avgUnitCostByItem(farmId, [...new Set(consumptions.map((c) => c.bag.itemId))]);
  let foodKg = 0;
  let foodCostBob = 0;
  let missing = false;
  for (const c of consumptions) {
    foodKg += c.quantityKg;
    const unitCost = unitCosts.get(c.bag.itemId);
    const kg = kgPerUnit(c.bag.item.unit, c.bag.weightKg);
    if (unitCost == null || kg == null) {
      missing = true;
      continue;
    }
    foodCostBob += c.quantityKg * (unitCost / kg);
  }
  return { foodKg, foodCostBob, missing };
}

/** Selección de Prisma para `costOfConsumptions`. */
export const consumptionCostSelect = {
  quantityKg: true,
  bag: { select: { itemId: true, weightKg: true, item: { select: { unit: true } } } },
} as const;
