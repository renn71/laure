import { prisma, InventoryCategory, MovementType, AnimalType } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { logActivity } from "../../../lib/activity-logger.js";
import { getActiveCycleId } from "../../reproductive-cycles/services/reproductive-cycles.service.js";
import type { z } from "zod";
import type { createItemSchema, updateItemSchema, createMovementSchema } from "../schemas/inventory.schema.js";
import { applyStockDelta, checkStockLow, resolveWarehouse, setStockAbsolute } from "../../warehouses/services/stock.service.js";
import { movementInclude } from "../../warehouses/services/movements.service.js";
import { resolveUserWarehouse } from "../../warehouses/services/access.service.js";
import { getInventorySettings } from "../../warehouses/services/settings.service.js";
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
export async function listItems(farmId: string, category?: string, warehouseId?: string) {
  const where: Record<string, unknown> = { farmId };
  if (category && Object.values(InventoryCategory).includes(category as InventoryCategory)) {
    where.category = category;
  }
  if (warehouseId) where.stocks = { some: { warehouseId } };
  const items = await prisma.inventoryItem.findMany({
    where,
    include: {
      stocks: {
        select: { warehouseId: true, quantity: true, minStock: true, warehouse: { select: { id: true, name: true, isActive: true } } },
        orderBy: { warehouse: { name: "asc" } },
      },
    },
    orderBy: { name: "asc" },
  });
  if (!warehouseId) return items;
  return items.map((i) => {
    const row = i.stocks.find((st) => st.warehouseId === warehouseId);
    return { ...i, warehouseStock: row?.quantity ?? 0, warehouseMinStock: row?.minStock ?? null };
  });
}

export async function createItem(farmId: string, data: z.infer<typeof createItemSchema>, userId?: string) {
  const { specs, initialStock, ...rest } = data;
  const whIds = (initialStock ?? []).map((l) => l.warehouseId);
  if (new Set(whIds).size !== whIds.length) throw new AppError(400, "Hay almacenes repetidos en el stock inicial", "DUPLICATE_WAREHOUSE");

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
  const existing = await prisma.inventoryItem.findFirst({ where: { id, farmId } });
  if (!existing) return null;
  const { specs, ...rest } = data;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return prisma.inventoryItem.update({ where: { id }, data: { ...rest, ...(specs !== undefined ? { specs: specs as any } : {}) } });
}

export async function deleteItem(farmId: string, id: string): Promise<boolean> {
  const existing = await prisma.inventoryItem.findFirst({
    where: { id, farmId },
    include: { _count: { select: { movements: true, foodBags: true } } },
  });
  if (!existing) return false;
  if (existing._count.movements > 0 || existing._count.foodBags > 0) {
    // El kardex y los costos de lotes dependen de sus movimientos: no se borra.
    throw new AppError(409, "El insumo tiene movimientos registrados y no se puede borrar", "HAS_HISTORY");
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
  const where: Record<string, unknown> = { farmId, type: { in: [MovementType.ANIMAL_TREATMENT, MovementType.BATCH_TREATMENT] } };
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
  if (!item) throw new AppError(404, "Item not found");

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

  const settings = await getInventorySettings(farmId);
  const movement = await prisma.$transaction(async (tx) => {
    // Almacén según lo pedido o la configuración de la granja (principal / asignado al usuario), con permisos por almacén.
    const warehouse = opts.withoutStock ? null : await resolveUserWarehouse(tx, farmId, userId, warehouseId, settings);

    // ADJUSTMENT = conteo físico: `quantity` es el saldo real del almacén. El resto suma o resta.
    let balanceAfter: number | null = null;
    let used: LotUse = { lotNumber: lot?.lotNumber ?? null, detail: [] };
    if (!warehouse) {
      // Sin almacén no hay existencias que mover.
    } else if (type === MovementType.ADJUSTMENT) {
      await setStockAbsolute(tx, { farmId, warehouseId: warehouse.id, itemId: id, quantity });
      balanceAfter = quantity;
      await trimLots(tx, id, warehouse.id);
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
        recordedAt: at,
        ...rest,
      },
      include: movementInclude,
    });

    if (type === MovementType.ENTRY && item.category === InventoryCategory.FOOD && bagCount && weightPerBag) {
      // El costo ingresado ya es por unidad del insumo; el costo por kg se calcula al consumir (lib/food-cost.ts).
      const last = await tx.foodBag.findFirst({ where: { itemId: id, farmId }, orderBy: { bagNumber: "desc" }, select: { bagNumber: true } });
      const existingCount = last?.bagNumber ?? 0;
      const bags = Array.from({ length: bagCount }, (_, i) => ({
        farmId,
        itemId: id,
        warehouseId: mov.warehouseId,
        bagNumber: existingCount + i + 1,
        weightKg: weightPerBag,
      }));
      await tx.foodBag.createMany({ data: bags });
    }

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
