import { prisma, FoodBagStatus, InventoryCategory, MovementType, Prisma, TransferStatus } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type { createTransferSchema, listTransfersQuerySchema } from "../schemas/warehouses.schema.js";
import { applyStockDelta, checkStockLow, resolveWarehouse } from "./stock.service.js";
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

async function nextNumber(tx: Tx, farmId: string) {
  const last = await tx.inventoryTransfer.findFirst({ where: { farmId }, orderBy: { number: "desc" }, select: { number: true } });
  return (last?.number ?? 0) + 1;
}

/** Traslada al destino las bolsas selladas del origen (hasta `quantity`). Devuelve cuántas se movieron. */
async function moveSealedBags(tx: Tx, farmId: string, itemId: string, fromId: string, toId: string, quantity: number) {
  const bags = await tx.foodBag.findMany({
    where: { farmId, itemId, warehouseId: fromId, status: FoodBagStatus.SEALED },
    orderBy: { bagNumber: "asc" },
    take: Math.floor(quantity),
    select: { id: true },
  });
  if (bags.length > 0) await tx.foodBag.updateMany({ where: { id: { in: bags.map((b) => b.id) } }, data: { warehouseId: toId } });
  return bags.length;
}

/** Lotes que salieron del origen en esta transferencia. */
const sentLots = (tx: Tx, transferId: string, itemId: string) =>
  tx.inventoryMovement.findFirst({
    where: { transferId, itemId, type: MovementType.TRANSFER_OUT },
    select: { lotNumber: true, lotDetail: true },
  });

/** Entrada al destino de cada línea (y las bolsas de alimento). */
async function receiveLines(
  tx: Tx,
  t: { id: string; farmId: string; number: number; fromWarehouseId: string; toWarehouseId: string; lines: { itemId: string; quantity: number; item: { category: InventoryCategory } }[] },
  userId: string,
  at: Date,
) {
  for (const line of t.lines) {
    const balanceAfter = await applyStockDelta(tx, {
      farmId: t.farmId, warehouseId: t.toWarehouseId, itemId: line.itemId, delta: line.quantity, allowNegative: true,
    });
    const sent = await sentLots(tx, t.id, line.itemId);
    await addPortions(tx, { farmId: t.farmId, itemId: line.itemId, warehouseId: t.toWarehouseId }, sent?.lotDetail);
    const bags = line.item.category === InventoryCategory.FOOD
      ? await moveSealedBags(tx, t.farmId, line.itemId, t.fromWarehouseId, t.toWarehouseId, line.quantity)
      : 0;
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
    const items = await tx.inventoryItem.findMany({ where: { farmId, id: { in: itemIds } }, select: { id: true, category: true } });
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
        lines: { create: body.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })) },
      },
      include: { lines: { include: { item: { select: { category: true } } } } },
    });

    for (const line of t.lines) {
      const used = await consumeLots(tx, { itemId: line.itemId, warehouseId: from.id, quantity: line.quantity, at, treatment: false });
      const balanceAfter = await applyStockDelta(tx, {
        farmId, warehouseId: from.id, itemId: line.itemId, delta: -line.quantity, allowNegative: settings.allowNegativeStock,
      });
      await tx.inventoryMovement.create({
        data: {
          farmId,
          itemId: line.itemId,
          userId,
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
    if (instant) await receiveLines(tx, t, userId, at);

    return tx.inventoryTransfer.findUniqueOrThrow({ where: { id: t.id }, include: transferInclude });
  });

  for (const line of transfer.lines) await checkStockLow(farmId, line.itemId, transfer.fromWarehouseId);
  return transfer;
}

/** Recepción en destino de una transferencia en tránsito. */
export async function receiveTransfer(farmId: string, id: string, userId: string) {
  const settings = await getInventorySettings(farmId);
  return prisma.$transaction(async (tx) => {
    const t = await tx.inventoryTransfer.findFirst({
      where: { id, farmId },
      include: { lines: { include: { item: { select: { category: true } } } } },
    });
    if (!t) throw new AppError(404, "Transferencia no encontrada", "TRANSFER_NOT_FOUND");
    if (t.status !== TransferStatus.IN_TRANSIT) throw new AppError(409, "La transferencia no está en tránsito", "TRANSFER_NOT_IN_TRANSIT");
    await assertWarehouseAllowed(tx, farmId, userId, t.toWarehouseId, settings);

    const at = new Date();
    await receiveLines(tx, t, userId, at);
    await tx.inventoryTransfer.update({
      where: { id },
      data: { status: TransferStatus.RECEIVED, receivedAt: at, receivedById: userId },
    });
    return tx.inventoryTransfer.findUniqueOrThrow({ where: { id }, include: transferInclude });
  });
}

/** Anula una transferencia en tránsito: el stock vuelve al origen. */
export async function cancelTransfer(farmId: string, id: string, userId: string) {
  const settings = await getInventorySettings(farmId);
  return prisma.$transaction(async (tx) => {
    const t = await tx.inventoryTransfer.findFirst({ where: { id, farmId }, include: { lines: true } });
    if (!t) throw new AppError(404, "Transferencia no encontrada", "TRANSFER_NOT_FOUND");
    if (t.status !== TransferStatus.IN_TRANSIT) throw new AppError(409, "Solo se anulan transferencias en tránsito", "TRANSFER_NOT_IN_TRANSIT");
    await assertWarehouseAllowed(tx, farmId, userId, t.fromWarehouseId, settings);

    const at = new Date();
    for (const line of t.lines) {
      const balanceAfter = await applyStockDelta(tx, {
        farmId, warehouseId: t.fromWarehouseId, itemId: line.itemId, delta: line.quantity, allowNegative: true,
      });
      const sent = await sentLots(tx, t.id, line.itemId);
      await addPortions(tx, { farmId, itemId: line.itemId, warehouseId: t.fromWarehouseId }, sent?.lotDetail);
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
    await tx.inventoryTransfer.update({ where: { id }, data: { status: TransferStatus.CANCELLED, cancelledAt: at } });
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
