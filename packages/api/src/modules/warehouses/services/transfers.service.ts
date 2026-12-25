import { prisma, InventoryCategory, MovementType, Prisma, TransferStatus } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { fmtQty } from "../../../lib/format.js";
import type { z } from "zod";
import type { createTransferSchema, listTransfersQuerySchema, receiveTransferSchema } from "../schemas/warehouses.schema.js";
import { applyStockDelta, checkStockLow, getWarehouseQuantity, lockNumbering, resolveWarehouse } from "./stock.service.js";
import { landBags, takeBags } from "./bags.service.js";
import type { InventorySettings } from "../lib/settings.js";
import { assertWarehouseAllowed } from "./access.service.js";
import { getInventorySettings } from "./settings.service.js";
import { addPortions, consumeLots } from "../../inventory/services/lots.service.js";

type Tx = Prisma.TransactionClient;

const transferInclude = {
  fromWarehouse: { select: { id: true, name: true } },
  toWarehouse: { select: { id: true, name: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
  receivedBy: { select: { id: true, firstName: true, lastName: true } },
  lines: { include: { item: { select: { id: true, name: true, unit: true, category: true } } } },
} as const;

const lineInclude = { include: { item: { select: { id: true, unit: true, category: true } } } } as const;

async function nextNumber(tx: Tx, farmId: string) {
  await lockNumbering(tx, farmId);
  const last = await tx.inventoryTransfer.findFirst({ where: { farmId }, orderBy: { number: "desc" }, select: { number: true } });
  return (last?.number ?? 0) + 1;
}

/** Lotes que salieron del origen en esta transferencia. */
const sentLots = (tx: Tx, transferId: string, itemId: string) =>
  tx.inventoryMovement.findFirst({
    where: { transferId, itemId, type: MovementType.TRANSFER_OUT },
    select: { lotNumber: true, lotDetail: true, undo: true },
  });

type Line = { id: string; itemId: string; quantity: number; item: { id: string; unit: string; category: InventoryCategory } };
type TransferRow = { id: string; farmId: string; number: number; fromWarehouseId: string; toWarehouseId: string; lines: Line[] };

/** Cierra una transferencia en tránsito. Si dos personas la reciben (o anulan) a la vez, solo una mueve el stock. */
async function closeTransit(tx: Tx, farmId: string, id: string, data: Prisma.InventoryTransferUncheckedUpdateManyInput, message: string) {
  const res = await tx.inventoryTransfer.updateMany({ where: { id, farmId, status: TransferStatus.IN_TRANSIT }, data });
  const t = await tx.inventoryTransfer.findFirst({ where: { id, farmId }, include: { lines: lineInclude } });
  if (!t) throw new AppError(404, "Transferencia no encontrada", "TRANSFER_NOT_FOUND");
  if (res.count === 0) throw new AppError(409, message, "TRANSFER_NOT_IN_TRANSIT");
  return t;
}

/** Entrada al destino de cada línea (y las bolsas de alimento). */
async function receiveLines(
  tx: Tx,
  t: TransferRow,
  userId: string,
  at: Date,
  settings: InventorySettings,
) {
  for (const line of t.lines) {
    const balanceAfter = await applyStockDelta(tx, {
      farmId: t.farmId, warehouseId: t.toWarehouseId, itemId: line.itemId, delta: line.quantity, allowNegative: true,
    });
    const sent = await sentLots(tx, t.id, line.itemId);
    await addPortions(tx, { farmId: t.farmId, itemId: line.itemId, warehouseId: t.toWarehouseId }, sent?.lotDetail);
    if (line.item.category === InventoryCategory.FOOD && !sent?.undo) {
      // Enviada antes de que las bolsas viajaran con la transferencia: siguen en el origen.
      const stockAfter = await getWarehouseQuantity(tx, t.fromWarehouseId, line.itemId);
      await takeBags(tx, { farmId: t.farmId, item: line.item, warehouseId: t.fromWarehouseId, moved: line.quantity, stockAfter, settings }, { kind: "transfer", transferId: t.id });
    }
    const bags = await landBags(tx, t.id, line.itemId, t.toWarehouseId);
    await tx.inventoryMovement.create({
      data: {
        farmId: t.farmId,
        itemId: line.itemId,
        userId,
        type: MovementType.TRANSFER_IN,
        quantity: line.quantity,
        warehouseId: t.toWarehouseId,
        targetWarehouseId: t.fromWarehouseId,
        transferId: t.id,
        balanceAfter,
        lotNumber: sent?.lotNumber,
        notes: bags > 0 ? `T-${t.number} · ${bags} bolsa(s)` : `T-${t.number}`,
        recordedAt: at,
      },
    });
  }
}

/**
 * Crea una transferencia. Según la configuración de la granja llega al instante (OUT + IN) o queda en tránsito
 * (solo OUT) hasta que alguien la recibe en el destino.
 */
export async function createTransfer(farmId: string, userId: string, body: z.infer<typeof createTransferSchema>) {
  if (body.fromWarehouseId === body.toWarehouseId) {
    throw new AppError(400, "El origen y el destino deben ser distintos", "SAME_WAREHOUSE");
  }
  const itemIds = body.lines.map((l) => l.itemId);
  if (new Set(itemIds).size !== itemIds.length) {
    throw new AppError(400, "Hay insumos repetidos en la transferencia", "DUPLICATE_ITEMS");
  }
  const settings = await getInventorySettings(farmId);
  const instant = settings.transferMode === "INSTANT";
  const at = body.recordedAt ? new Date(body.recordedAt) : new Date();

  const transfer = await prisma.$transaction(async (tx) => {
    const from = await resolveWarehouse(tx, farmId, body.fromWarehouseId);
    const to = await resolveWarehouse(tx, farmId, body.toWarehouseId);
    await assertWarehouseAllowed(tx, farmId, userId, from.id, settings);
    const items = await tx.inventoryItem.findMany({ where: { farmId, id: { in: itemIds } }, select: { id: true } });
    if (items.length !== itemIds.length) throw new AppError(404, "Algún insumo no existe en la granja", "ITEM_NOT_FOUND");

    const t = await tx.inventoryTransfer.create({
      data: {
        farmId,
        number: await nextNumber(tx, farmId),
        fromWarehouseId: from.id,
        toWarehouseId: to.id,
        status: instant ? TransferStatus.RECEIVED : TransferStatus.IN_TRANSIT,
        notes: body.notes?.trim() || null,
        createdById: userId,
        sentAt: at,
        ...(instant ? { receivedAt: at, receivedById: userId } : {}),
        lines: { create: body.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity, ...(instant ? { receivedQuantity: l.quantity } : {}) })) },
      },
      include: { lines: lineInclude },
    });

    for (const line of t.lines) {
      const used = await consumeLots(tx, { itemId: line.itemId, warehouseId: from.id, quantity: line.quantity, at, treatment: false });
      const balanceAfter = await applyStockDelta(tx, {
        farmId, warehouseId: from.id, itemId: line.itemId, delta: -line.quantity, allowNegative: settings.allowNegativeStock,
      });
      const bagsTaken = await takeBags(
        tx,
        { farmId, item: line.item, warehouseId: from.id, moved: line.quantity, stockAfter: balanceAfter, settings },
        { kind: "transfer", transferId: t.id },
      );
      await tx.inventoryMovement.create({
        data: {
          farmId,
          itemId: line.itemId,
          userId,
          undo: { bagsTaken },
          type: MovementType.TRANSFER_OUT,
          lotNumber: used.lotNumber,
          ...(used.detail.length ? { lotDetail: used.detail } : {}),
          quantity: line.quantity,
          warehouseId: from.id,
          targetWarehouseId: to.id,
          transferId: t.id,
          balanceAfter,
          notes: [`T-${t.number}`, instant ? null : "en tránsito", body.notes?.trim()].filter(Boolean).join(" · "),
          recordedAt: at,
        },
      });
    }
    if (instant) await receiveLines(tx, t, userId, at, settings);

    return tx.inventoryTransfer.findUniqueOrThrow({ where: { id: t.id }, include: transferInclude });
  });

  for (const line of transfer.lines) await checkStockLow(farmId, line.itemId);
  return transfer;
}

/** Lo que no llegó: entra completo al destino y se da de baja la diferencia, para que el faltante quede a la vista. */
async function discardMissing(tx: Tx, t: TransferRow, line: Line, missing: number, userId: string, at: Date, settings: InventorySettings) {
  const used = await consumeLots(tx, { itemId: line.itemId, warehouseId: t.toWarehouseId, quantity: missing, at, treatment: false });
  const balanceAfter = await applyStockDelta(tx, { farmId: t.farmId, warehouseId: t.toWarehouseId, itemId: line.itemId, delta: -missing, allowNegative: true });
  await takeBags(tx, { farmId: t.farmId, item: line.item, warehouseId: t.toWarehouseId, moved: missing, stockAfter: balanceAfter, settings }, { kind: "exit" });
  await tx.inventoryMovement.create({
    data: {
      farmId: t.farmId,
      itemId: line.itemId,
      userId,
      type: MovementType.DISCARD,
      quantity: missing,
      balanceAfter,
      warehouseId: t.toWarehouseId,
      transferId: t.id,
      lotNumber: used.lotNumber,
      ...(used.detail.length ? { lotDetail: used.detail } : {}),
      notes: `Faltante de T-${t.number}: salieron ${fmtQty(line.quantity)}, llegaron ${fmtQty(line.quantity - missing)}`,
      recordedAt: at,
    },
  });
}

/** Recepción en destino de una transferencia en tránsito. `lines` trae solo lo que llegó distinto de lo enviado. */
export async function receiveTransfer(farmId: string, id: string, userId: string, body: z.infer<typeof receiveTransferSchema> = {}) {
  const settings = await getInventorySettings(farmId);
  const transfer = await prisma.$transaction(async (tx) => {
    const at = new Date();
    const t = await closeTransit(tx, farmId, id, { status: TransferStatus.RECEIVED, receivedAt: at, receivedById: userId }, "La transferencia no está en tránsito");
    await assertWarehouseAllowed(tx, farmId, userId, t.toWarehouseId, settings);
    const arrived = new Map((body.lines ?? []).map((l) => [l.itemId, l.quantity]));
    for (const itemId of arrived.keys()) {
      if (!t.lines.some((l) => l.itemId === itemId)) throw new AppError(400, "Un insumo no pertenece a esta transferencia", "LINE_NOT_FOUND");
    }

    await receiveLines(tx, t, userId, at, settings);
    for (const line of t.lines) {
      const received = arrived.get(line.itemId) ?? line.quantity;
      const missing = Math.round((line.quantity - received) * 1000) / 1000;
      if (missing < 0) throw new AppError(400, `No puede llegar más de lo que salió (${fmtQty(line.quantity)} ${line.item.unit})`, "RECEIVED_TOO_MUCH");
      await tx.inventoryTransferLine.update({ where: { id: line.id }, data: { receivedQuantity: received } });
      if (missing > 0) await discardMissing(tx, t, line, missing, userId, at, settings);
    }
    return tx.inventoryTransfer.findUniqueOrThrow({ where: { id }, include: transferInclude });
  });
  for (const line of transfer.lines) await checkStockLow(farmId, line.itemId);
  return transfer;
}

/** Anula una transferencia en tránsito: el stock vuelve al origen. */
export async function cancelTransfer(farmId: string, id: string, userId: string) {
  const settings = await getInventorySettings(farmId);
  return prisma.$transaction(async (tx) => {
    const at = new Date();
    const t = await closeTransit(tx, farmId, id, { status: TransferStatus.CANCELLED, cancelledAt: at }, "Solo se anulan transferencias en tránsito");
    await assertWarehouseAllowed(tx, farmId, userId, t.fromWarehouseId, settings);

    for (const line of t.lines) {
      const balanceAfter = await applyStockDelta(tx, {
        farmId, warehouseId: t.fromWarehouseId, itemId: line.itemId, delta: line.quantity, allowNegative: true,
      });
      const sent = await sentLots(tx, t.id, line.itemId);
      await addPortions(tx, { farmId, itemId: line.itemId, warehouseId: t.fromWarehouseId }, sent?.lotDetail);
      await landBags(tx, t.id, line.itemId, t.fromWarehouseId);
      await tx.inventoryMovement.create({
        data: {
          farmId,
          itemId: line.itemId,
          userId,
          type: MovementType.TRANSFER_IN,
          quantity: line.quantity,
          warehouseId: t.fromWarehouseId,
          targetWarehouseId: t.toWarehouseId,
          transferId: t.id,
          balanceAfter,
          notes: `T-${t.number} anulada · devolución al origen`,
          recordedAt: at,
        },
      });
    }
    return tx.inventoryTransfer.findUniqueOrThrow({ where: { id }, include: transferInclude });
  });
}

export async function listTransfers(farmId: string, q: z.infer<typeof listTransfersQuerySchema>) {
  const where: Prisma.InventoryTransferWhereInput = { farmId };
  if (q.status) where.status = q.status;
  if (q.warehouseId) where.OR = [{ fromWarehouseId: q.warehouseId }, { toWarehouseId: q.warehouseId }];
  return prisma.inventoryTransfer.findMany({
    where,
    include: transferInclude,
    orderBy: [{ sentAt: "desc" }, { number: "desc" }],
    take: q.limit ?? 100,
  });
}
