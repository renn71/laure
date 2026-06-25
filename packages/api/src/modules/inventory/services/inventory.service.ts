import { prisma, InventoryCategory, MovementType, AnimalType } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { logActivity } from "../../../lib/activity-logger.js";
import { getActiveCycleId } from "../../reproductive-cycles/services/reproductive-cycles.service.js";
import type { z } from "zod";
import type { createItemSchema, updateItemSchema, createMovementSchema } from "../schemas/inventory.schema.js";

async function checkStockLow(farmId: string, itemId: string) {
  const item = await prisma.inventoryItem.findUnique({ where: { id: itemId } });
  if (!item || item.minStock == null) return;
  if (item.stock <= item.minStock) {
    await prisma.alert.create({
      data: {
        farmId,
        type: "STOCK_LOW",
        severity: item.stock === 0 ? "HIGH" : "MEDIUM",
        message: `Stock bajo: ${item.name} — ${item.stock} ${item.unit} (mín: ${item.minStock})`,
      },
    });
  }
}

export async function listItems(farmId: string, category?: string) {
  const where: Record<string, unknown> = { farmId };
  if (category && Object.values(InventoryCategory).includes(category as InventoryCategory)) {
    where.category = category;
  }
  return prisma.inventoryItem.findMany({ where, orderBy: { name: "asc" } });
}

export async function createItem(farmId: string, data: z.infer<typeof createItemSchema>) {
  const { specs, ...rest } = data;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return prisma.inventoryItem.create({ data: { farmId, ...rest, ...(specs !== undefined ? { specs: specs as any } : {}) } });
}

export async function updateItem(farmId: string, id: string, data: z.infer<typeof updateItemSchema>) {
  const existing = await prisma.inventoryItem.findFirst({ where: { id, farmId } });
  if (!existing) return null;
  const { specs, ...rest } = data;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return prisma.inventoryItem.update({ where: { id }, data: { ...rest, ...(specs !== undefined ? { specs: specs as any } : {}) } });
}

export async function deleteItem(farmId: string, id: string): Promise<boolean> {
  const existing = await prisma.inventoryItem.findFirst({ where: { id, farmId } });
  if (!existing) return false;
  await prisma.inventoryItem.delete({ where: { id } });
  return true;
}

export async function listMovements(farmId: string, id: string) {
  const existing = await prisma.inventoryItem.findFirst({ where: { id, farmId } });
  if (!existing) return null;
  return prisma.inventoryMovement.findMany({
    where: { itemId: id, farmId },
    include: { animal: { select: { id: true, earTag: true } } },
    orderBy: { recordedAt: "desc" },
    take: 200,
  });
}

export async function listFarmTreatments(
  farmId: string,
  query: { dateFrom?: string; dateTo?: string; animalId?: string; limit?: number },
) {
  const where: Record<string, unknown> = { farmId, type: MovementType.ANIMAL_TREATMENT };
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
      user: { select: { id: true, firstName: true, lastName: true } },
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
) {
  const item = await prisma.inventoryItem.findFirst({ where: { id, farmId } });
  if (!item) throw new AppError(404, "Item not found");

  const { type, quantity, animalId, batchId, unitCostBob, recordedAt, bagCount, weightPerBag, ...rest } = data;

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

  if (type === MovementType.BATCH_TREATMENT && !batchId) {
    throw new AppError(400, "batchId is required for batch treatment", "BATCH_ID_REQUIRED");
  }

  let newStock: number;
  if (type === MovementType.ADJUSTMENT) {
    newStock = quantity;
  } else if (type === MovementType.ENTRY) {
    newStock = item.stock + quantity;
  } else {
    newStock = item.stock - quantity;
    if (newStock < 0) throw new AppError(400, "Stock insuficiente");
  }

  const movement = await prisma.$transaction(async (tx) => {
    const mov = await tx.inventoryMovement.create({
      data: {
        farmId,
        itemId: id,
        animalId: animalId ?? null,
        batchId: batchId ?? null,
        cycleId,
        userId,
        type,
        quantity,
        unitCostBob: unitCostBob ?? null,
        recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
        ...rest,
      },
      include: { animal: { select: { id: true, earTag: true } } },
    });
    await tx.inventoryItem.update({ where: { id }, data: { stock: newStock } });

    if (type === MovementType.ENTRY && item.category === InventoryCategory.FOOD && bagCount && weightPerBag) {
      const costPerKg = unitCostBob != null && weightPerBag > 0 ? unitCostBob / weightPerBag : null;
      const existingCount = await tx.foodBag.count({ where: { itemId: id, farmId } });
      const bags = Array.from({ length: bagCount }, (_, i) => ({
        farmId,
        itemId: id,
        bagNumber: existingCount + i + 1,
        weightKg: weightPerBag,
      }));
      await tx.foodBag.createMany({ data: bags });
      if (costPerKg != null && unitCostBob != null) {
        await tx.inventoryMovement.update({
          where: { id: mov.id },
          data: { unitCostBob: unitCostBob / bagCount },
        });
      }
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

  await checkStockLow(farmId, id);

  return movement;
}
