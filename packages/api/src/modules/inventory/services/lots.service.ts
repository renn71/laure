import { Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { isExpired, pickLots, type LotTake } from "../../../lib/lots.js";

/**
 * Lotes de un insumo (número, vencimiento y saldo). Se llevan para toda la granja, no por almacén:
 * lo que hay en un lote nunca puede superar el stock total; la diferencia es stock "sin lote".
 */

type Tx = Prisma.TransactionClient;
const round = (n: number) => Math.round(n * 1000) / 1000;

const openLots = (tx: Tx, itemId: string) =>
  tx.inventoryLot.findMany({ where: { itemId, closedAt: null }, orderBy: { expiresAt: "asc" } });

async function decrease(tx: Tx, taken: LotTake[]) {
  for (const t of taken) {
    const lot = await tx.inventoryLot.update({ where: { id: t.id }, data: { quantity: { decrement: t.quantity } } });
    if (lot.quantity <= 0.0005) await tx.inventoryLot.update({ where: { id: t.id }, data: { quantity: 0, closedAt: new Date() } });
  }
}

/** Ingreso con número de lote: suma al lote abierto del mismo número o lo crea. */
export async function addToLot(tx: Tx, args: { farmId: string; itemId: string; lotNumber: string; expiresAt: Date; quantity: number }) {
  const existing = await tx.inventoryLot.findFirst({ where: { itemId: args.itemId, lotNumber: args.lotNumber, closedAt: null } });
  if (existing) {
    if (existing.expiresAt.toISOString().slice(0, 10) !== args.expiresAt.toISOString().slice(0, 10)) {
      throw new AppError(409, `El lote ${args.lotNumber} ya está registrado con otro vencimiento`, "LOT_EXPIRY_MISMATCH");
    }
    return tx.inventoryLot.update({ where: { id: existing.id }, data: { quantity: { increment: args.quantity } } });
  }
  return tx.inventoryLot.create({ data: args });
}

/**
 * Descuenta una salida de los lotes. Llamar ANTES de mover el stock. Devuelve los números de lote usados.
 * En tratamientos no se usa producto vencido; en salidas y bajas sí se puede (es como se desecha).
 */
export async function consumeLots(
  tx: Tx,
  args: { itemId: string; quantity: number; at: Date; treatment: boolean; lotId?: string },
): Promise<string | null> {
  const lots = await openLots(tx, args.itemId);

  if (args.lotId) {
    const lot = lots.find((l) => l.id === args.lotId);
    if (!lot) throw new AppError(404, "El lote no existe o ya se terminó", "LOT_NOT_FOUND");
    if (args.treatment && isExpired(lot.expiresAt, args.at)) {
      throw new AppError(409, `El lote ${lot.lotNumber} está vencido: dalo de baja en vez de aplicarlo`, "LOT_EXPIRED");
    }
    if (args.quantity > lot.quantity + 0.0005) {
      throw new AppError(409, `El lote ${lot.lotNumber} solo tiene ${lot.quantity}`, "LOT_INSUFFICIENT");
    }
    await decrease(tx, [{ id: lot.id, lotNumber: lot.lotNumber, quantity: args.quantity }]);
    return lot.lotNumber;
  }

  const { taken, rest } = pickLots(lots, args.quantity, { at: args.at, skipExpired: args.treatment });
  if (args.treatment && rest > 0) {
    const item = await tx.inventoryItem.findUniqueOrThrow({ where: { id: args.itemId }, select: { stock: true } });
    const unlotted = round(item.stock - lots.reduce((s, l) => s + l.quantity, 0));
    const hasExpired = lots.some((l) => l.quantity > 0 && isExpired(l.expiresAt, args.at));
    if (hasExpired && rest > unlotted + 0.0005) {
      throw new AppError(409, "Lo que queda de este producto está vencido: dalo de baja", "LOT_EXPIRED");
    }
  }
  await decrease(tx, taken);
  return taken.map((t) => t.lotNumber).join(", ") || null;
}

/** Tras un conteo, ajuste o anulación: si los lotes suman más que el stock, se recortan (el más antiguo primero). */
export async function trimLots(tx: Tx, itemId: string) {
  const [item, lots] = await Promise.all([
    tx.inventoryItem.findUniqueOrThrow({ where: { id: itemId }, select: { stock: true } }),
    openLots(tx, itemId),
  ]);
  const excess = round(lots.reduce((s, l) => s + l.quantity, 0) - Math.max(item.stock, 0));
  if (excess > 0) await decrease(tx, pickLots(lots, excess, { at: new Date(), skipExpired: false }).taken);
}
