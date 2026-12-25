import { kgPerUnit } from "../../../lib/food-units.js";

/**
 * Bolsas de alimento contra el stock del insumo. Si el insumo se mide en peso (kg, qq, t), una bolsa vale los kg que
 * le quedan; si se mide por bolsa o saco, vale 1 hasta que se vacía. Puro.
 */

const TOLERANCE = 0.01;
const round = (n: number) => Math.round(n * 1000) / 1000;

export type BagLeft = { id: string; status: "SEALED" | "OPEN"; bagNumber: number; leftKg: number };
/** `partial`: solo se sacaron `kg` de la bolsa, que sigue abierta. */
export type BagTake = { id: string; kg: number; status: "SEALED" | "OPEN"; partial?: boolean };

export const isWeightUnit = (unit: string) => kgPerUnit(unit) != null;

/** Unidades del insumo que representa una bolsa con `leftKg` adentro. */
export function bagStock(unit: string, leftKg: number): number {
  const kg = kgPerUnit(unit);
  return kg == null ? 1 : round(leftKg / kg);
}

/** Entrada con bolsas: la cantidad tiene que ser lo que suman (1 % de margen por redondeos). */
export function bagsMatchQuantity(unit: string, quantity: number, count: number, weightKg: number): boolean {
  const total = bagStock(unit, weightKg) * count;
  return Math.abs(total - quantity) <= Math.max(total * 0.01, TOLERANCE);
}

/**
 * Qué bolsas salen con un movimiento. Primero las selladas enteras que entren en `amount`; después se abre lo que
 * haga falta hasta cubrir `must` (lo que ya no puede quedar en bolsas porque el stock no lo respalda).
 * Ambas cantidades van en unidades del insumo.
 */
export function planBagExit(unit: string, bags: BagLeft[], args: { amount: number; must: number }): BagTake[] {
  const perUnit = kgPerUnit(unit);
  // Por peso se trabaja en kg; por bolsa, contando bolsas.
  const size = (b: BagLeft) => (perUnit == null ? 1 : b.leftKg);
  let amount = perUnit == null ? Math.floor(args.amount + TOLERANCE) : args.amount * perUnit;
  let must = perUnit == null ? Math.floor(args.must + TOLERANCE) : args.must * perUnit;
  const sorted = [...bags].sort((a, b) => a.bagNumber - b.bagNumber);
  const taken: BagTake[] = [];
  const used = new Set<string>();
  const take = (b: BagLeft) => {
    taken.push({ id: b.id, kg: round(b.leftKg), status: b.status });
    used.add(b.id);
    amount -= size(b);
    must -= size(b);
  };

  for (const b of sorted) if (b.status === "SEALED" && size(b) <= amount + TOLERANCE) take(b);
  const rest = [...sorted.filter((b) => b.status === "OPEN"), ...sorted.filter((b) => b.status === "SEALED")].filter((b) => !used.has(b.id));
  for (const b of rest) {
    if (must <= TOLERANCE) break;
    if (size(b) <= must + TOLERANCE) take(b);
    else if (perUnit != null) {
      taken.push({ id: b.id, kg: round(must), status: b.status, partial: true });
      break;
    }
  }
  return taken;
}

/** Cuánto de las bolsas ya no tiene respaldo en el stock tras una salida de `moved` (nunca más que lo que salió). */
export function unbackedBags(args: { moved: number; stockAfter: number; inBags: number }): number {
  return round(Math.max(0, Math.min(args.moved, args.inBags - args.stockAfter)));
}
