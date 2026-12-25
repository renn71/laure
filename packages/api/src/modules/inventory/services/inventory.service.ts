import { prisma, InventoryCategory, MovementType, AnimalType, type Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { logActivity } from "../../../lib/activity-logger.js";
import { getActiveCycleId } from "../../reproductive-cycles/services/reproductive-cycles.service.js";
import type { z } from "zod";
import type { createItemSchema, updateItemSchema, createMovementSchema } from "../schemas/inventory.schema.js";
import { applyStockDelta, checkStockLow, inTransitStock, resolveWarehouse, setStockAbsolute } from "../../warehouses/services/stock.service.js";
import { movementInclude } from "../../warehouses/services/movements.service.js";
import { resolveUserWarehouse } from "../../warehouses/services/access.service.js";
import { getInventorySettings } from "../../warehouses/services/settings.service.js";
import { addBags, takeBags, type MovementUndo } from "../../warehouses/services/bags.service.js";
import { bagStock, bagsMatchQuantity } from "../../warehouses/lib/bags.js";
import { sameUnit } from "../../../lib/food-units.js";
import { fmtQty } from "../../../lib/format.js";
import { addToLot, consumeLots, trimLots, type LotUse } from "./lots.service.js";
import { featureOn } from "../../../core/farm-features.js";

/** Número y vencimiento van juntos: uno sin el otro no permite controlar el lote. */
function lotOf(lotNumber?: string, expiresAt?: string) {
  if (!lotNumber && !expiresAt) return null;
  if (!lotNumber || !expiresAt) throw new AppError(400, "Indica el número de lote y su vencimiento", "LOT_INCOMPLETE");
  return { lotNumber, expiresAt: new Date(expiresAt) };
}

/**
 * Insumos con su stock por almacén (`stocks`). Con `warehouseId`, `warehouseStock` es la existencia
 * en ese almacén y se omiten los insumos sin registro allí.
 */
export async function listItems(farmId: string, category?: string, warehouseId?: string, archived = false) {
  const where: Record<string, unknown> = { farmId, archivedAt: archived ? { not: null } : null };
  if (category && Object.values(InventoryCategory).includes(category as InventoryCategory)) {
    where.category = category;
  }
  if (warehouseId) where.stocks = { some: { warehouseId } };
  const transit = await inTransitStock(farmId);
  const rows = await prisma.inventoryItem.findMany({
    where,
    include: {
      stocks: {
        select: { warehouseId: true, quantity: true, minStock: true, warehouse: { select: { id: true, name: true, isActive: true } } },
        orderBy: { warehouse: { name: "asc" } },
      },
    },
    orderBy: { name: "asc" },
  });
  // `inTransit`: salió de un almacén y todavía no llegó al otro (no está en `stock`).
  const items = rows.map((i) => ({ ...i, inTransit: transit.byItem.get(i.id) ?? 0 }));
  if (!warehouseId) return items;
  return items.map((i) => {
    const row = i.stocks.find((st) => st.warehouseId === warehouseId);
    return { ...i, warehouseStock: row?.quantity ?? 0, warehouseMinStock: row?.minStock ?? null, inTransit: transit.byDestination.get(`${i.id}:${warehouseId}`) ?? 0 };
  });
}

/** Dos insumos con el mismo nombre se confunden al elegir y parten el stock en dos. */
async function assertFreeName(farmId: string, name: string, exceptId?: string) {
  const same = await prisma.inventoryItem.findFirst({
    where: { farmId, name: { equals: name.trim(), mode: "insensitive" }, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { name: true, unit: true, archivedAt: true },
  });
  if (!same) return;
  throw new AppError(
    409,
    same.archivedAt
      ? `"${same.name}" ya existe y está archivado: restáuralo en vez de crear otro`
      : `Ya existe "${same.name}" (${same.unit}). Si es otra presentación, agrégala al nombre`,
    "ITEM_NAME_TAKEN",
  );
}

export async function createItem(farmId: string, data: z.infer<typeof createItemSchema>, userId?: string) {
  const { specs, initialStock, ...rest } = data;
  const whIds = (initialStock ?? []).map((l) => l.warehouseId);
  if (new Set(whIds).size !== whIds.length) throw new AppError(400, "Hay almacenes repetidos en el stock inicial", "DUPLICATE_WAREHOUSE");

  await assertFreeName(farmId, rest.name);
  const useLots = await featureOn(farmId, "lots");

  const itemId = await prisma.$transaction(async (tx) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const item = await tx.inventoryItem.create({ data: { farmId, ...rest, ...(specs !== undefined ? { specs: specs as any } : {}) } });
    for (const line of initialStock ?? []) {
      const warehouse = await resolveWarehouse(tx, farmId, line.warehouseId);
      const balanceAfter = await applyStockDelta(tx, { farmId, warehouseId: warehouse.id, itemId: item.id, delta: line.quantity });
      const lot = useLots ? lotOf(line.lotNumber, line.expiresAt) : undefined;
      if (lot) await addToLot(tx, { farmId, itemId: item.id, warehouseId: warehouse.id, ...lot, quantity: line.quantity });
      await tx.inventoryMovement.create({
        data: {
          lotNumber: lot?.lotNumber ?? null,
          farmId,
          itemId: item.id,
          warehouseId: warehouse.id,
          userId: userId ?? null,
          type: MovementType.ENTRY,
          quantity: line.quantity,
          balanceAfter,
          unitCostBob: line.unitCostBob ?? null,
          notes: "Stock inicial",
        },
      });
    }
    return item.id;
  });
  return prisma.inventoryItem.findUniqueOrThrow({ where: { id: itemId }, include: { stocks: true } });
}

export async function updateItem(farmId: string, id: string, data: z.infer<typeof updateItemSchema>) {
  const existing = await prisma.inventoryItem.findFirst({ where: { id, farmId }, include: { _count: { select: { movements: true } } } });
  if (!existing) return null;
  const { specs, archived, ...rest } = data;
  if (rest.name && rest.name.trim().toLowerCase() !== existing.name.trim().toLowerCase()) await assertFreeName(farmId, rest.name, id);
  if (rest.unit && existing._count.movements > 0 && !sameUnit(rest.unit, existing.unit)) {
    // El stock y el historial están en la unidad vieja: 40 ml no son 40 frascos.
    throw new AppError(409, `Ya tiene movimientos en ${existing.unit}: no se puede pasar a ${rest.unit}. Crea otro insumo con esa unidad y archiva este`, "UNIT_LOCKED");
  }
  if (archived) await assertCanArchive(farmId, existing);
  return prisma.inventoryItem.update({
    where: { id },
    data: {
      ...rest,
      ...(archived !== undefined ? { archivedAt: archived ? (existing.archivedAt ?? new Date()) : null } : {}),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...(specs !== undefined ? { specs: specs as any } : {}),
    },
  });
}

/** Solo se archiva lo que no tiene stock ni está en uso: si no, desaparecería algo que todavía existe. */
async function assertCanArchive(farmId: string, item: { id: string; unit: string }) {
  const [withStock, transit, protocol, plan] = await Promise.all([
    prisma.warehouseStock.findFirst({ where: { itemId: item.id, quantity: { not: 0 } }, include: { warehouse: { select: { name: true } } } }),
    inTransitStock(farmId, item.id),
    prisma.healthProtocol.findFirst({ where: { farmId, inventoryItemId: item.id, isActive: true }, select: { name: true } }),
    prisma.farmTask.findFirst({ where: { farmId, inventoryItemId: item.id, treatmentPlanId: { not: null }, status: { in: ["PENDING", "IN_PROGRESS"] } }, select: { id: true } }),
  ]);
  if (withStock) {
    const fix = withStock.quantity > 0 ? "dalo de baja" : "corrige el saldo con un conteo";
    throw new AppError(409, `Todavía hay ${fmtQty(withStock.quantity)} ${item.unit} en ${withStock.warehouse.name}: ${fix} antes de archivar`, "ITEM_HAS_STOCK");
  }
  if (transit.byItem.get(item.id)) throw new AppError(409, "Hay una transferencia de este insumo en camino", "ITEM_IN_TRANSIT");
  if (protocol) throw new AppError(409, `Lo usa el calendario sanitario: "${protocol.name}"`, "ITEM_IN_PROTOCOL");
  if (plan) throw new AppError(409, "Hay un tratamiento en curso con este producto", "ITEM_IN_TREATMENT");
}

export async function deleteItem(farmId: string, id: string): Promise<boolean> {
  const existing = await prisma.inventoryItem.findFirst({
    where: { id, farmId },
    include: { _count: { select: { movements: true, foodBags: true } } },
  });
  if (!existing) return false;
  if (existing._count.movements > 0 || existing._count.foodBags > 0) {
    // El kardex y los costos de lotes dependen de sus movimientos: no se borra.
    throw new AppError(409, "El insumo tiene historial y no se puede borrar: archívalo", "HAS_HISTORY");
  }
  await prisma.inventoryItem.delete({ where: { id } });
  return true;
}

export async function listMovements(farmId: string, id: string) {
  const existing = await prisma.inventoryItem.findFirst({ where: { id, farmId } });
  if (!existing) return null;
  return prisma.inventoryMovement.findMany({
    where: { itemId: id, farmId },
    include: movementInclude,
    orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
    take: 200,
  });
}

export async function listFarmTreatments(
  farmId: string,
  query: { dateFrom?: string; dateTo?: string; animalId?: string; limit?: number },
) {
  const where: Record<string, unknown> = { farmId, voidedAt: null, type: { in: [MovementType.ANIMAL_TREATMENT, MovementType.BATCH_TREATMENT] } };
  if (query.animalId) where.animalId = query.animalId;
  if (query.dateFrom || query.dateTo) {
    where.recordedAt = {
      ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
    };
  }
  return prisma.inventoryMovement.findMany({
    where,
    include: {
      item: { select: { id: true, name: true, unit: true, category: true } },
      animal: { select: { id: true, earTag: true, type: true } },
      batch: { select: { id: true, code: true } },
      user: { select: { id: true, firstName: true, lastName: true } },
      warehouse: { select: { id: true, name: true } },
      photos: { select: { id: true } },
    },
    orderBy: { recordedAt: "desc" },
    take: query.limit ?? 200,
  });
}

export async function addMovement(
  farmId: string,
  id: string,
  userId: string,
  data: z.infer<typeof createMovementSchema>,
  /** `withoutStock`: tratamiento con producto que no está cargado en el almacén; queda en el historial (y cuenta el retiro) sin descontar. */
  opts: { withoutStock?: boolean } = {},
) {
  const item = await prisma.inventoryItem.findFirst({ where: { id, farmId } });
  if (!item) throw new AppError(404, "Insumo no encontrado", "ITEM_NOT_FOUND");

  const { type, quantity, animalId, batchId, unitCostBob, recordedAt, bagCount, weightPerBag, warehouseId, lotNumber, expiresAt, lotId, ...rest } = data;
  const at = recordedAt ? new Date(recordedAt) : new Date();
  // Sin control de lotes no se piden ni se exigen, pero se siguen descontando para que cuadren si se reactiva.
  const useLots = await featureOn(farmId, "lots");
  const lot = useLots && type === MovementType.ENTRY ? lotOf(lotNumber, expiresAt) : null;

  let cycleId: string | null = null;
  if (animalId) {
    const animal = await prisma.animal.findFirst({ where: { id: animalId, farmId } });
    if (!animal) throw new AppError(400, "Animal not found in this farm");
    if (animal.type === AnimalType.MOTHER && type === MovementType.ANIMAL_TREATMENT) {
      cycleId = await getActiveCycleId(farmId, animalId);
    }
  }

  if (batchId) {
    const batch = await prisma.animalBatch.findFirst({ where: { id: batchId, farmId } });
    if (!batch) throw new AppError(400, "Batch not found in this farm");
  }

  if (quantity <= 0 && type !== MovementType.ADJUSTMENT) {
    throw new AppError(400, "La cantidad debe ser mayor a cero", "INVALID_QUANTITY");
  }

  if (type === MovementType.BATCH_TREATMENT && !batchId) {
    throw new AppError(400, "batchId is required for batch treatment", "BATCH_ID_REQUIRED");
  }

  const withBags = type === MovementType.ENTRY && item.category === InventoryCategory.FOOD && (bagCount != null || weightPerBag != null);
  if (withBags) {
    if (!bagCount || !weightPerBag) throw new AppError(400, "Indica cuántas bolsas son y cuánto pesa cada una", "BAGS_INCOMPLETE");
    if (!bagsMatchQuantity(item.unit, quantity, bagCount, weightPerBag)) {
      const total = bagStock(item.unit, weightPerBag) * bagCount;
      throw new AppError(400, `${bagCount} bolsas de ${fmtQty(weightPerBag)} kg son ${fmtQty(total)} ${item.unit}, no ${fmtQty(quantity)}`, "BAGS_MISMATCH");
    }
  }

  const settings = await getInventorySettings(farmId);
  const movement = await prisma.$transaction(async (tx) => {
    // Almacén según lo pedido o la configuración de la granja (principal / asignado al usuario), con permisos por almacén.
    const warehouse = opts.withoutStock ? null : await resolveUserWarehouse(tx, farmId, userId, warehouseId, settings);

    // ADJUSTMENT = conteo físico: `quantity` es el saldo real del almacén. El resto suma o resta.
    let balanceAfter: number | null = null;
    const undo: MovementUndo = {};
    let used: LotUse = { lotNumber: lot?.lotNumber ?? null, detail: [] };
    if (!warehouse) {
      // Sin almacén no hay existencias que mover.
    } else if (type === MovementType.ADJUSTMENT) {
      const delta = await setStockAbsolute(tx, { farmId, warehouseId: warehouse.id, itemId: id, quantity });
      balanceAfter = quantity;
      await trimLots(tx, id, warehouse.id);
      if (delta < 0) await takeBags(tx, { farmId, item, warehouseId: warehouse.id, moved: -delta, stockAfter: quantity, settings }, { kind: "count" });
    } else {
      if (type !== MovementType.ENTRY) {
        const treatment = type === MovementType.ANIMAL_TREATMENT || type === MovementType.BATCH_TREATMENT;
        used = await consumeLots(tx, { itemId: id, warehouseId: warehouse.id, quantity, at, treatment: treatment && useLots, lotId: useLots ? lotId : undefined });
        if (!useLots) used = { lotNumber: null, detail: used.detail };
      } else if (lot) {
        await addToLot(tx, { farmId, itemId: id, warehouseId: warehouse.id, ...lot, quantity });
      }
      const delta = type === MovementType.ENTRY ? quantity : -quantity;
      balanceAfter = await applyStockDelta(tx, { farmId, warehouseId: warehouse.id, itemId: id, delta, allowNegative: settings.allowNegativeStock });
      if (delta < 0) undo.bagsTaken = await takeBags(tx, { farmId, item, warehouseId: warehouse.id, moved: quantity, stockAfter: balanceAfter, settings }, { kind: "exit" });
      else if (withBags) undo.bagsAdded = await addBags(tx, { farmId, itemId: id, warehouseId: warehouse.id, count: bagCount!, weightKg: weightPerBag! });
    }

    const retires = !!item.withdrawalDays && item.withdrawalDays > 0;
    if (retires && batchId && type === MovementType.BATCH_TREATMENT) {
      const batch = await tx.animalBatch.findUniqueOrThrow({ where: { id: batchId }, select: { withdrawalUntil: true } });
      undo.withdrawalBefore = batch.withdrawalUntil?.toISOString() ?? null;
    } else if (retires && animalId && type === MovementType.ANIMAL_TREATMENT) {
      const animal = await tx.animal.findUniqueOrThrow({ where: { id: animalId }, select: { withdrawalUntil: true } });
      undo.withdrawalBefore = animal.withdrawalUntil?.toISOString() ?? null;
    }

    const mov = await tx.inventoryMovement.create({
      data: {
        farmId,
        itemId: id,
        warehouseId: warehouse?.id ?? null,
        animalId: animalId ?? null,
        batchId: batchId ?? null,
        cycleId,
        userId,
        type,
        quantity,
        balanceAfter,
        unitCostBob: unitCostBob ?? null,
        lotNumber: used.lotNumber,
        ...(used.detail.length ? { lotDetail: used.detail } : {}),
        ...(Object.keys(undo).length ? { undo: undo as Prisma.InputJsonValue } : {}),
        recordedAt: at,
        ...rest,
      },
      include: movementInclude,
    });

    // Período de retiro: el lote no puede despacharse a venta hasta que se cumpla.
    if (batchId && type === MovementType.BATCH_TREATMENT && item.withdrawalDays && item.withdrawalDays > 0) {
      const until = new Date(mov.recordedAt);
      until.setDate(until.getDate() + item.withdrawalDays);
      await tx.animalBatch.updateMany({
        where: { id: batchId, OR: [{ withdrawalUntil: null }, { withdrawalUntil: { lt: until } }] },
        data: { withdrawalUntil: until },
      });
    }

    if (animalId && type === MovementType.ANIMAL_TREATMENT && item.withdrawalDays && item.withdrawalDays > 0) {
      const until = new Date(mov.recordedAt);
      until.setDate(until.getDate() + item.withdrawalDays);
      await tx.animal.updateMany({
        where: { id: animalId, farmId, OR: [{ withdrawalUntil: null }, { withdrawalUntil: { lt: until } }] },
        data: { withdrawalUntil: until },
      });
    }

    return mov;
  });

  if (movement.animalId && type === MovementType.ANIMAL_TREATMENT) {
    await logActivity(prisma, {
      farmId,
      animalId: movement.animalId,
      action: "TREATMENT_APPLIED",
      userId,
      notes: (rest as { notes?: string }).notes ?? null,
      details: {
        itemName: item.name,
        itemUnit: item.unit,
        itemCategory: item.category,
        quantity,
        diagnosis: (rest as { diagnosis?: string }).diagnosis ?? null,
      },
      recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
    });
  }

  if (movement.batchId && type === MovementType.BATCH_TREATMENT) {
    await prisma.batchActivityLog.create({
      data: {
        farmId,
        batchId: movement.batchId,
        action: "TREATMENT_APPLIED",
        userId,
        details: { itemName: item.name, itemUnit: item.unit, quantity, diagnosis: rest.diagnosis ?? null, lotNumber: movement.lotNumber },
        recordedAt: at,
      },
    });
  }

  await checkStockLow(farmId, id);

  return movement;
}
