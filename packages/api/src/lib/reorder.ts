/** Qué conviene comprar, según el consumo de los últimos 30 días y lo que ya está pedido. Puro. */

export const REORDER_ALERT_DAYS = 14;

export function reorderAdvice(i: { stock: number; minStock: number | null; used30d: number; onOrder: number }) {
  const daily = i.used30d / 30;
  const available = Math.max(i.stock, 0) + i.onOrder;
  const daysLeft = daily > 0 ? Math.floor(Math.max(i.stock, 0) / daily) : null;
  const belowMin = i.minStock != null && i.minStock > 0 && available <= i.minStock;
  const runningOut = daily > 0 && available / daily < REORDER_ALERT_DAYS;
  // Se repone hasta cubrir un mes de consumo o el doble del mínimo, lo que sea mayor.
  const target = Math.max((i.minStock ?? 0) * 2, i.used30d);
  const suggested = belowMin || runningOut ? Math.max(Math.ceil(target - available), 1) : 0;
  return { daysLeft, suggested };
}
