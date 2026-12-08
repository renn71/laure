/** Diferencias de un conteo físico. Puro (sin base de datos). */

export type CountLineInput = { itemId: string; systemQuantity: number; countedQuantity: number | null };

export type CountAdjustment = { itemId: string; systemQuantity: number; countedQuantity: number; difference: number };

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Líneas contadas cuya cantidad difiere del sistema; las no contadas (null) se ignoran. */
export function countAdjustments(lines: CountLineInput[]): CountAdjustment[] {
  return lines
    .filter((l): l is CountLineInput & { countedQuantity: number } => l.countedQuantity != null)
    .map((l) => ({ ...l, difference: round(l.countedQuantity - l.systemQuantity) }))
    .filter((l) => l.difference !== 0);
}

export function countSummary(lines: CountLineInput[]) {
  const counted = lines.filter((l) => l.countedQuantity != null).length;
  const adjustments = countAdjustments(lines);
  return {
    total: lines.length,
    counted,
    pending: lines.length - counted,
    withDifference: adjustments.length,
    surplus: adjustments.filter((a) => a.difference > 0).length,
    shortage: adjustments.filter((a) => a.difference < 0).length,
  };
}
