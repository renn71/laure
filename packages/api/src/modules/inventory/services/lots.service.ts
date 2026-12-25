import { Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { lockStock } from "../../warehouses/services/stock.service.js";
import { isExpired, pickLots, type LotTake } from "../../../lib/lots.js";

/**
 * Lotes de un insumo (número, vencimiento y saldo) por almacén. Lo que suman los lotes de un almacén nunca
 * puede superar su stock; la diferencia es stock "sin lote".
 */

type Tx = Prisma.TransactionClient;
const round = (n: number) => Math.round(n * 1000) / 1000;

export type LotPortion = { lotNumber: string; expiresAt: string; quantity: number };
export type LotUse = { lotNumber: string | null; detail: LotPortion[] };

const openLots = (tx: Tx, itemId: string, warehouseId: string) =>
  tx.inventoryLot.findMany({
    where: { itemId, closedAt: null, OR: [{ warehouseId }, { warehouseId: null }] },
    orderBy: { expiresAt: "asc" },
  });

async function warehouseQuantity(tx: Tx, itemId: string, warehouseId: string) {
  const row = await tx.warehouseStock.findUnique({ where: { warehouseId_itemId: { warehouseId, itemId } } });
  return row?.quantity ?? 0;
}

/** Sumar o restar decimales en la base deja restos: el saldo se guarda redondeado. */
async function cleanLot<L extends { id: string; quantity: number }>(tx: Tx, lot: L) {
  const quantity = round(lot.quantity);
  return quantity === lot.quantity ? lot : tx.inventoryLot.update({ where: { id: lot.id }, data: { quantity } });
}

async function decrease(tx: Tx, taken: LotTake[]) {
  for (const t of taken) {
    const lot = await tx.inventoryLot.update({ where: { id: t.id }, data: { quantity: { decrement: t.quantity } } });
    if (lot.quantity <= 0.0005) await tx.inventoryLot.update({ where: { id: t.id }, data: { quantity: 0, closedAt: new Date() } });
    else await cleanLot(tx, lot);
  }
}

function describe(taken: LotTake[], lots: { id: string; expiresAt: Date }[]): LotUse {
  const detail = taken.map((t) => ({
    lotNumber: t.lotNumber,
    expiresAt: lots.find((l) => l.id === t.id)!.expiresAt.toISOString(),
    quantity: t.quantity,
  }));
  return { lotNumber: detail.map((d) => d.lotNumber).join(", ") || null, detail };
}

/** Ingreso con número de lote: suma al lote abierto del mismo número en ese almacén o lo crea. */
export async function addToLot(
  tx: Tx,
  args: { farmId: string; itemId: string; warehouseId: string; lotNumber: string; expiresAt: Date; quantity: number },
) {
  const existing = await tx.inventoryLot.findFirst({
    where: { itemId: args.itemId, warehouseId: args.warehouseId, lotNumber: args.lotNumber, closedAt: null },
  });
  if (existing) {
    if (existing.expiresAt.toISOString().slice(0, 10) !== args.expiresAt.toISOString().slice(0, 10)) {
      throw new AppError(409, `El lote ${args.lotNumber} ya está registrado con otro vencimiento`, "LOT_EXPIRY_MISMATCH");
    }
    return cleanLot(tx, await tx.inventoryLot.update({ where: { id: existing.id }, data: { quantity: { increment: args.quantity } } }));
  }
  return tx.inventoryLot.create({ data: args });
}

/**
 * Descuenta una salida de los lotes del almacén. Llamar ANTES de mover el stock.
 * En tratamientos no se usa producto vencido; en salidas y bajas sí se puede (es como se desecha).
 */
export async function consumeLots(
  tx: Tx,
  args: { itemId: string; warehouseId: string; quantity: number; at: Date; treatment: boolean; lotId?: string },
): Promise<LotUse> {
  await lockStock(tx, args.warehouseId, args.itemId);
  const lots = await openLots(tx, args.itemId, args.warehouseId);

  if (args.lotId) {
    const lot = lots.find((l) => l.id === args.lotId);
    if (!lot) throw new AppError(404, "Ese lote no está en el almacén o ya se terminó", "LOT_NOT_FOUND");
    if (args.treatment && isExpired(lot.expiresAt, args.at)) {
      throw new AppError(409, `El lote ${lot.lotNumber} está vencido: dalo de baja en vez de aplicarlo`, "LOT_EXPIRED");
    }
    if (args.quantity > lot.quantity + 0.0005) {
      throw new AppError(409, `El lote ${lot.lotNumber} solo tiene ${lot.quantity}`, "LOT_INSUFFICIENT");
    }
    const taken = [{ id: lot.id, lotNumber: lot.lotNumber, quantity: args.quantity }];
    await decrease(tx, taken);
    return describe(taken, lots);
  }

  const { taken, rest } = pickLots(lots, args.quantity, { at: args.at, skipExpired: args.treatment });
  if (args.treatment && rest > 0) {
    const stock = await warehouseQuantity(tx, args.itemId, args.warehouseId);
    const unlotted = round(stock - lots.reduce((s, l) => s + l.quantity, 0));
    const hasExpired = lots.some((l) => l.quantity > 0 && isExpired(l.expiresAt, args.at));
    if (hasExpired && rest > unlotted + 0.0005) {
      throw new AppError(409, "Lo que queda de este producto está vencido: dalo de baja", "LOT_EXPIRED");
    }
  }
  await decrease(tx, taken);
  return describe(taken, lots);
}

/** Tras un conteo, ajuste o anulación: si los lotes suman más que el stock del almacén, se recortan. */
export async function trimLots(tx: Tx, itemId: string, warehouseId: string) {
  const lots = await openLots(tx, itemId, warehouseId);
  const stock = await warehouseQuantity(tx, itemId, warehouseId);
  const excess = round(lots.reduce((s, l) => s + l.quantity, 0) - Math.max(stock, 0));
  if (excess > 0) await decrease(tx, pickLots(lots, excess, { at: new Date(), skipExpired: false }).taken);
}

/** Repone en un almacén las porciones de lote que viajaron en una transferencia. */
export async function addPortions(tx: Tx, args: { farmId: string; itemId: string; warehouseId: string }, detail: unknown) {
  if (!Array.isArray(detail)) return;
  for (const p of detail as LotPortion[]) {
    await addToLot(tx, { ...args, lotNumber: p.lotNumber, expiresAt: new Date(p.expiresAt), quantity: p.quantity });
  }
}
