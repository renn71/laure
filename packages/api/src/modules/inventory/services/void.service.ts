import { prisma, FoodBagStatus, InventoryCategory, MovementType, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { applyStockDelta, checkStockLow } from "../../warehouses/services/stock.service.js";
import { assertWarehouseAllowed } from "../../warehouses/services/access.service.js";
import { restoreBags, type MovementUndo } from "../../warehouses/services/bags.service.js";
import { addPortions, consumeLots, trimLots } from "./lots.service.js";

type Tx = Prisma.TransactionClient;
type Movement = Prisma.InventoryMovementGetPayload<{ include: { item: true } }>;

const TREATMENTS: MovementType[] = [MovementType.ANIMAL_TREATMENT, MovementType.BATCH_TREATMENT];

/** Movimientos que son parte de otra cosa: se corrigen desde ahí, o quedarían a medias. */
function assertVoidable(m: Movement) {
  const notes = m.notes ?? "";
  if (m.transferId || m.type === MovementType.TRANSFER_IN || m.type === MovementType.TRANSFER_OUT) {
    throw new AppError(409, "Es parte de una transferencia: haz otra de vuelta para corregirla", "VOID_TRANSFER");
  }
  if (m.countId || m.type === MovementType.ADJUSTMENT) {
    throw new AppError(409, "Un conteo o ajuste no se anula: registra otro con la cantidad correcta", "VOID_ADJUSTMENT");
  }
  if (/^(Compra|Anulación de compra) c[a-z0-9]{20,}$/.test(notes)) {
    throw new AppError(409, "Viene de una compra: anúlala desde Compras", "VOID_PURCHASE");
  }
  if (/^(Consumo bolsa #\d+|Bolsa #\d+ vaciada)$/.test(notes)) {
    throw new AppError(409, "Es el consumo de una bolsa de alimento. Si el stock quedó mal, haz un conteo", "VOID_FOOD");
  }
}

/** Bolsas que creó una entrada. Las entradas anteriores no lo guardaban: se reconocen porque nacieron en el mismo momento. */
async function bagsOf(tx: Tx, m: Movement): Promise<string[]> {
  const saved = (m.undo as MovementUndo | null)?.bagsAdded;
  if (saved) return saved;
  if (m.item.category !== InventoryCategory.FOOD) return [];
  const near = (ms: number) => new Date(m.createdAt.getTime() + ms);
  const rows = await tx.foodBag.findMany({ where: { itemId: m.itemId, notes: null, createdAt: { gte: near(-5000), lte: near(5000) } }, select: { id: true } });
  return rows.map((r) => r.id);
}

async function undoEntry(tx: Tx, m: Movement, warehouseId: string) {
  const ids = await bagsOf(tx, m);
  if (ids.length > 0) {
    const removed = await tx.foodBag.deleteMany({
      where: { id: { in: ids }, status: FoodBagStatus.SEALED, warehouseId, transferId: null, consumptions: { none: {} } },
    });
    if (removed.count !== ids.length) throw new AppError(409, "Ya se abrieron, movieron o sacaron bolsas de esta entrada: no se puede anular", "VOID_BAGS_USED");
  }
  if (m.lotNumber) {
    const lot = await tx.inventoryLot.findFirst({ where: { itemId: m.itemId, warehouseId, lotNumber: m.lotNumber, closedAt: null } });
    if (!lot || lot.quantity < m.quantity - 0.0005) throw new AppError(409, `Ya se usó parte del lote ${m.lotNumber}: no se puede anular la entrada`, "VOID_LOT_USED");
    await consumeLots(tx, { itemId: m.itemId, warehouseId, quantity: m.quantity, at: new Date(), treatment: false, lotId: lot.id });
  }
  const balance = await applyStockDelta(tx, { farmId: m.farmId, warehouseId, itemId: m.itemId, delta: -m.quantity });
  await trimLots(tx, m.itemId, warehouseId);
  return balance;
}

async function undoExit(tx: Tx, m: Movement, warehouseId: string) {
  const balance = await applyStockDelta(tx, { farmId: m.farmId, warehouseId, itemId: m.itemId, delta: m.quantity });
  await addPortions(tx, { farmId: m.farmId, itemId: m.itemId, warehouseId }, m.lotDetail);
  await restoreBags(tx, (m.undo as MovementUndo | null)?.bagsTaken ?? []);
  return balance;
}

/**
 * El tratamiento anulado había fijado el retiro del animal o lote: vuelve al mayor entre el que tenía antes y el de
 * los demás tratamientos. Si no se guardó el anterior, o algo lo cambió después, no se toca (más vale retener de más).
 */
async function undoWithdrawal(tx: Tx, m: Movement) {
  const before = (m.undo as MovementUndo | null)?.withdrawalBefore;
  if (before === undefined || !m.item.withdrawalDays) return;
  const untilOf = (at: Date, days: number) => {
    const d = new Date(at);
    d.setDate(d.getDate() + days);
    return d;
  };
  const mine = untilOf(m.recordedAt, m.item.withdrawalDays);
  const target = m.batchId ? { batchId: m.batchId } : { animalId: m.animalId };
  const others = await tx.inventoryMovement.findMany({
    where: { ...target, farmId: m.farmId, voidedAt: null, type: { in: TREATMENTS }, item: { withdrawalDays: { gt: 0 } } },
    select: { recordedAt: true, item: { select: { withdrawalDays: true } } },
  });
  const dates = others.map((o) => untilOf(o.recordedAt, o.item.withdrawalDays!));
  if (before) dates.push(new Date(before));
  const until = dates.length > 0 ? new Date(Math.max(...dates.map((d) => d.getTime()))) : null;
  if (m.batchId) await tx.animalBatch.updateMany({ where: { id: m.batchId, withdrawalUntil: mine }, data: { withdrawalUntil: until } });
  else if (m.animalId) await tx.animal.updateMany({ where: { id: m.animalId, withdrawalUntil: mine }, data: { withdrawalUntil: until } });
}

/** El historial del animal o lote conserva el tratamiento, marcado como anulado. */
async function markActivity(tx: Tx, m: Movement) {
  if (!TREATMENTS.includes(m.type)) return;
  const near = { gte: new Date(m.createdAt.getTime() - 10_000), lte: new Date(m.createdAt.getTime() + 10_000) };
  const matches = (d: unknown) => {
    const x = d as { itemName?: string; quantity?: number; voided?: boolean } | null;
    return x?.itemName === m.item.name && x.quantity === m.quantity && !x.voided;
  };
  const voided = (d: unknown) => ({ ...(d as Prisma.JsonObject), voided: true });
  if (m.batchId) {
    const rows = await tx.batchActivityLog.findMany({ where: { batchId: m.batchId, action: "TREATMENT_APPLIED", createdAt: near } });
    const row = rows.find((r) => matches(r.details));
    if (row) await tx.batchActivityLog.update({ where: { id: row.id }, data: { details: voided(row.details) } });
  } else if (m.animalId) {
    const rows = await tx.animalActivityLog.findMany({ where: { animalId: m.animalId, action: "TREATMENT_APPLIED", createdAt: near } });
    const row = rows.find((r) => matches(r.details));
    if (row) await tx.animalActivityLog.update({ where: { id: row.id }, data: { details: voided(row.details) } });
  }
}

/**
 * Anula un movimiento mal cargado. El original queda a la vista, tachado, junto a un contramovimiento; ninguno de los dos
 * cuenta en costos, consumos ni reportes. Si después hubo un conteo, el saldo ya es el real y el stock no se toca.
 */
export async function voidMovement(farmId: string, id: string, userId: string, reason?: string) {
  const result = await prisma.$transaction(async (tx) => {
    const at = new Date();
    const claimed = await tx.inventoryMovement.updateMany({ where: { id, farmId, voidedAt: null }, data: { voidedAt: at } });
    const m = await tx.inventoryMovement.findFirst({ where: { id, farmId }, include: { item: true } });
    if (!m) throw new AppError(404, "Movimiento no encontrado", "MOVEMENT_NOT_FOUND");
    if (claimed.count === 0) throw new AppError(409, "El movimiento ya está anulado", "ALREADY_VOIDED");
    assertVoidable(m);
    if (m.warehouseId) await assertWarehouseAllowed(tx, farmId, userId, m.warehouseId);

    const countedAfter = m.warehouseId
      ? await tx.inventoryMovement.count({
          where: { itemId: m.itemId, warehouseId: m.warehouseId, type: MovementType.ADJUSTMENT, createdAt: { gt: m.createdAt } },
        })
      : 0;
    const stockChanged = !!m.warehouseId && countedAfter === 0;
    const user = await tx.user.findUnique({ where: { id: userId }, select: { firstName: true, lastName: true } });
    const why = `Anulado por ${user ? `${user.firstName} ${user.lastName}` : "—"}${reason ? `: ${reason}` : ""}${countedAfter ? " (sin mover stock: después hubo un conteo)" : ""}`;
    await tx.inventoryMovement.update({ where: { id }, data: { notes: [m.notes, why].filter(Boolean).join(" · ") } });

    if (stockChanged) {
      const entry = m.type === MovementType.ENTRY;
      const balanceAfter = entry ? await undoEntry(tx, m, m.warehouseId!) : await undoExit(tx, m, m.warehouseId!);
      await tx.inventoryMovement.create({
        data: {
          farmId,
          itemId: m.itemId,
          warehouseId: m.warehouseId,
          userId,
          type: entry ? MovementType.EXIT : MovementType.ENTRY,
          quantity: m.quantity,
          balanceAfter,
          lotNumber: m.lotNumber,
          voidedAt: at,
          notes: `Anulación${reason ? `: ${reason}` : ""}`,
          recordedAt: at,
        },
      });
    }
    if (TREATMENTS.includes(m.type)) await undoWithdrawal(tx, m);
    await markActivity(tx, m);
    return { itemId: m.itemId, stockChanged };
  });
  await checkStockLow(farmId, result.itemId);
  return { ok: true, stockChanged: result.stockChanged };
}
