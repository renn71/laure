/**
 * Costo unitario de un insumo a partir de sus entradas con costo. Puro (sin base de datos).
 *
 * - AVERAGE: promedio ponderado de todas las entradas con costo (Σ cantidad·costo / Σ cantidad).
 * - LAST_COST: costo de la entrada más reciente.
 */

export type CostEntry = { quantity: number; unitCostBob: number; recordedAt: Date };
export type ValuationMethod = "AVERAGE" | "LAST_COST";

export function unitCost(entries: CostEntry[], method: ValuationMethod): number | null {
  const valid = entries.filter((e) => e.quantity > 0 && Number.isFinite(e.unitCostBob) && e.unitCostBob >= 0);
  if (valid.length === 0) return null;
  if (method === "LAST_COST") {
    const last = valid.reduce((a, b) => (b.recordedAt.getTime() >= a.recordedAt.getTime() ? b : a));
    return round4(last.unitCostBob);
  }
  const qty = valid.reduce((acc, e) => acc + e.quantity, 0);
  const total = valid.reduce((acc, e) => acc + e.quantity * e.unitCostBob, 0);
  return qty > 0 ? round4(total / qty) : null;
}

export function stockValue(quantity: number, cost: number | null): number | null {
  if (cost == null) return null;
  return Math.round(Math.max(quantity, 0) * cost * 100) / 100;
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;
