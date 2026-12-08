/** Reparto de una salida entre los lotes de un insumo: primero el que vence antes (FEFO). Puro. */

export type LotStock = { id: string; lotNumber: string; quantity: number; expiresAt: Date };
export type LotTake = { id: string; lotNumber: string; quantity: number };

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Un lote sirve hasta el día de su vencimiento inclusive. */
export function isExpired(expiresAt: Date, at: Date): boolean {
  return expiresAt.toISOString().slice(0, 10) < at.toISOString().slice(0, 10);
}

/** `rest` es lo que no cubren los lotes (sale del stock sin lote). Con `skipExpired` no se toca lo vencido. */
export function pickLots(lots: LotStock[], amount: number, opts: { at: Date; skipExpired: boolean }): { taken: LotTake[]; rest: number } {
  let rest = round(amount);
  const taken: LotTake[] = [];
  const ordered = [...lots].sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());
  for (const lot of ordered) {
    if (rest <= 0) break;
    if (lot.quantity <= 0 || (opts.skipExpired && isExpired(lot.expiresAt, opts.at))) continue;
    const quantity = round(Math.min(lot.quantity, rest));
    taken.push({ id: lot.id, lotNumber: lot.lotNumber, quantity });
    rest = round(rest - quantity);
  }
  return { taken, rest };
}
