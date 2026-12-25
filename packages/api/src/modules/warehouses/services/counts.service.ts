import { prisma, InventoryCountStatus, MovementType, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type { createCountSchema, updateCountLinesSchema } from "../schemas/warehouses.schema.js";
import { countAdjustments, countSummary } from "../lib/count.js";
import { applyStockDelta, checkStockLow, getWarehouseQuantity, lockNumbering, resolveWarehouse } from "./stock.service.js";
import { takeBags } from "./bags.service.js";
import { getInventorySettings } from "./settings.service.js";
import { trimLots } from "../../inventory/services/lots.service.js";
import { assertWarehouseAllowed } from "./access.service.js";

const countInclude = {
  warehouse: { select: { id: true, name: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
  appliedBy: { select: { id: true, firstName: true, lastName: true } },
} as const;

const linesInclude = {
  lines: {
    include: { item: { select: { id: true, name: true, unit: true, category: true } } },
    orderBy: { item: { name: "asc" as const } },
  },
} as const;

function withSummary<T extends { lines: { itemId: string; systemQuantity: number; countedQuantity: number | null }[] }>(c: T) {
  return { ...c, summary: countSummary(c.lines) };
}

export async function listCounts(farmId: string, warehouseId?: string) {
  const counts = await prisma.inventoryCount.findMany({
    where: { farmId, ...(warehouseId ? { warehouseId } : {}) },
    include: { ...countInclude, lines: { select: { itemId: true, systemQuantity: true, countedQuantity: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return counts.map(({ lines, ...c }) => ({ ...c, summary: countSummary(lines) }));
}

export async function getCount(farmId: string, id: string) {
  const c = await prisma.inventoryCount.findFirst({ where: { id, farmId }, include: { ...countInclude, ...linesInclude } });
  if (!c) throw new AppError(404, "Conteo no encontrado", "COUNT_NOT_FOUND");
  return withSummary(c);
}

/**
 * Abre un conteo: toma la foto del stock del sistema de cada insumo del almacén (o de una categoría).
 * Solo puede haber un conteo en borrador por almacén.
 */
export async function createCount(farmId: string, userId: string, body: z.infer<typeof createCountSchema>) {
  const warehouse = await resolveWarehouse(prisma, farmId, body.warehouseId);
  await assertWarehouseAllowed(prisma, farmId, userId, warehouse.id);
  const items = await prisma.inventoryItem.findMany({
    where: {
      farmId,
      archivedAt: null,
      ...(body.category ? { category: body.category } : {}),
      // Por defecto: lo que el almacén tiene registrado. Con includeAll: todos los insumos de la granja.
      ...(body.includeAll ? {} : { stocks: { some: { warehouseId: warehouse.id } } }),
    },
    select: { id: true, stocks: { where: { warehouseId: warehouse.id }, select: { quantity: true } } },
  });
  if (items.length === 0) throw new AppError(400, "No hay insumos para contar en este almacén", "COUNT_EMPTY");

  return prisma.$transaction(async (tx) => {
    await lockNumbering(tx, farmId);
    const open = await tx.inventoryCount.findFirst({ where: { warehouseId: warehouse.id, status: InventoryCountStatus.DRAFT } });
    if (open) throw new AppError(409, `Ya hay un conteo abierto en ${warehouse.name} (C-${open.number})`, "COUNT_ALREADY_OPEN");
    const last = await tx.inventoryCount.findFirst({ where: { farmId }, orderBy: { number: "desc" }, select: { number: true } });
    const c = await tx.inventoryCount.create({
      data: {
        farmId,
        number: (last?.number ?? 0) + 1,
        warehouseId: warehouse.id,
        notes: body.notes?.trim() || null,
        createdById: userId,
        lines: { create: items.map((i) => ({ itemId: i.id, systemQuantity: i.stocks[0]?.quantity ?? 0 })) },
      },
      include: { ...countInclude, ...linesInclude },
    });
    return withSummary(c);
  });
}

/** Cambia el conteo solo si sigue abierto. Con varios pedidos a la vez, uno gana y el resto recibe el error. */
async function closeOrTouch(tx: Prisma.TransactionClient, farmId: string, id: string, data: Prisma.InventoryCountUncheckedUpdateManyInput) {
  const res = await tx.inventoryCount.updateMany({ where: { id, farmId, status: InventoryCountStatus.DRAFT }, data });
  if (res.count > 0) return;
  const exists = await tx.inventoryCount.count({ where: { id, farmId } });
  if (!exists) throw new AppError(404, "Conteo no encontrado", "COUNT_NOT_FOUND");
  throw new AppError(409, "El conteo ya fue cerrado", "COUNT_CLOSED");
}

/** Carga o corrige cantidades contadas (null = sin contar). */
export async function updateCountLines(farmId: string, id: string, body: z.infer<typeof updateCountLinesSchema>) {
  await prisma.$transaction(async (tx) => {
    // Actualizar el conteo primero lo reserva: nadie lo aplica a mitad de esta carga.
    await closeOrTouch(tx, farmId, id, body.notes !== undefined ? { notes: body.notes?.trim() || null } : { updatedAt: new Date() });
    for (const l of body.lines) {
      await tx.inventoryCountLine.updateMany({ where: { countId: id, itemId: l.itemId }, data: { countedQuantity: l.countedQuantity } });
    }
  });
  return getCount(farmId, id);
}

/**
 * Aplica el conteo: por cada insumo contado con diferencia, ajusta el almacén en (contado − sistema al abrir).
 * Se aplica como diferencia sobre el stock actual para no pisar los movimientos hechos mientras se contaba.
 */
export async function applyCount(farmId: string, id: string, userId: string) {
  const settings = await getInventorySettings(farmId);
  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const at = new Date();
    // Primero se cierra: si dos personas lo aplican a la vez, solo una ajusta el stock.
    await closeOrTouch(tx, farmId, id, { status: InventoryCountStatus.APPLIED, appliedAt: at, appliedById: userId });
    const c = await tx.inventoryCount.findUniqueOrThrow({
      where: { id },
      include: { lines: { include: { item: { select: { id: true, unit: true, category: true } } } } },
    });
    if (c.lines.every((l) => l.countedQuantity == null)) throw new AppError(400, "No hay cantidades contadas", "COUNT_NOT_COUNTED");
    await assertWarehouseAllowed(tx, farmId, userId, c.warehouseId);

    const adjustments = countAdjustments(c.lines);
    for (const a of adjustments) {
      const current = await getWarehouseQuantity(tx, c.warehouseId, a.itemId);
      const balanceAfter = await applyStockDelta(tx, {
        farmId, warehouseId: c.warehouseId, itemId: a.itemId, delta: a.difference, allowNegative: true,
      });
      if (a.difference < 0) {
        await trimLots(tx, a.itemId, c.warehouseId);
        const item = c.lines.find((l) => l.itemId === a.itemId)!.item;
        await takeBags(tx, { farmId, item, warehouseId: c.warehouseId, moved: -a.difference, stockAfter: balanceAfter, settings }, { kind: "count" });
      }
      await tx.inventoryMovement.create({
        data: {
          farmId,
          itemId: a.itemId,
          userId,
          type: MovementType.ADJUSTMENT,
          quantity: balanceAfter,
          balanceAfter,
          warehouseId: c.warehouseId,
          countId: c.id,
          notes: `Conteo C-${c.number}: sistema ${a.systemQuantity}, contado ${a.countedQuantity} (${a.difference > 0 ? "+" : ""}${a.difference})${current !== a.systemQuantity ? ` · stock al aplicar ${current}` : ""}`,
          recordedAt: at,
        },
      });
    }
    return { warehouseId: c.warehouseId, itemIds: adjustments.map((a) => a.itemId) };
  });

  for (const itemId of result.itemIds) await checkStockLow(farmId, itemId);
  return getCount(farmId, id);
}

export async function cancelCount(farmId: string, id: string) {
  await closeOrTouch(prisma, farmId, id, { status: InventoryCountStatus.CANCELLED });
  return getCount(farmId, id);
}
