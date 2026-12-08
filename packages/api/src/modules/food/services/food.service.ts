import { prisma, FoodBagStatus, AnimalType, MovementType } from "@greeet/database";
import { applyStockDelta, getDefaultWarehouse, resolveWarehouse } from "../../warehouses/services/stock.service.js";
import { consumeLots } from "../../inventory/services/lots.service.js";
import { getInventorySettings } from "../../warehouses/services/settings.service.js";
import { AppError } from "../../../core/errors.js";
import { logActivity } from "../../../lib/activity-logger.js";
import { getActiveCycleId } from "../../reproductive-cycles/services/reproductive-cycles.service.js";
import type { z } from "zod";
import type {
  listBagsQuerySchema,
  updateBagSchema,
  addConsumptionSchema,
  listConsumptionsQuerySchema,
} from "../schemas/food.schema.js";

const WEIGHT_UNITS = /^(kg|kgs|kilo|kilos|kilogramo|kilogramos)$/i;

/**
 * Con foodStockMode = DEDUCT_ON_CONSUMPTION el alimento también descuenta stock del insumo, en el almacén de la bolsa:
 * si el insumo se mide en kg, cada consumo resta sus kg; si se mide por bolsa/saco, se resta 1 cuando la bolsa se vacía.
 * Nunca bloquea la alimentación por falta de stock (permite negativo, que queda visible en el kardex).
 */
async function deductFoodStock(
  farmId: string,
  bag: { id: string; itemId: string; warehouseId: string | null; bagNumber: number },
  userId: string | null,
  event: { kind: "consumption"; quantityKg: number; recordedAt: Date } | { kind: "empty" },
) {
  const settings = await getInventorySettings(farmId);
  if (settings.foodStockMode !== "DEDUCT_ON_CONSUMPTION") return;
  const item = await prisma.inventoryItem.findUnique({ where: { id: bag.itemId }, select: { unit: true } });
  if (!item) return;
  const byWeight = WEIGHT_UNITS.test(item.unit.trim());
  if (event.kind === "consumption" && !byWeight) return;
  if (event.kind === "empty" && byWeight) return;
  const quantity = event.kind === "consumption" ? event.quantityKg : 1;

  await prisma.$transaction(async (tx) => {
    const warehouseId = bag.warehouseId ?? (await getDefaultWarehouse(tx, farmId)).id;
    const { lotNumber } = await consumeLots(tx, { itemId: bag.itemId, warehouseId, quantity, at: new Date(), treatment: false });
    const balanceAfter = await applyStockDelta(tx, { farmId, warehouseId, itemId: bag.itemId, delta: -quantity, allowNegative: true });
    await tx.inventoryMovement.create({
      data: {
        lotNumber,
        farmId,
        itemId: bag.itemId,
        warehouseId,
        userId,
        type: MovementType.EXIT,
        quantity,
        balanceAfter,
        notes: event.kind === "consumption" ? `Consumo bolsa #${bag.bagNumber}` : `Bolsa #${bag.bagNumber} vaciada`,
        recordedAt: event.kind === "consumption" ? event.recordedAt : new Date(),
      },
    });
  });
}

export async function listBags(farmId: string, query: z.infer<typeof listBagsQuerySchema>) {
  const where: Record<string, unknown> = { farmId };
  if (query.status) where.status = query.status;
  if (query.itemId) where.itemId = query.itemId;
  if (query.warehouseId) where.warehouseId = query.warehouseId;
  return prisma.foodBag.findMany({
    where,
    include: { item: { select: { id: true, name: true, unit: true } }, warehouse: { select: { id: true, name: true } } },
    orderBy: [{ itemId: "asc" }, { bagNumber: "asc" }],
  });
}

export async function getBag(farmId: string, bagId: string) {
  const bag = await prisma.foodBag.findFirst({
    where: { id: bagId, farmId },
    include: {
      item: { select: { id: true, name: true, unit: true } },
      warehouse: { select: { id: true, name: true } },
      consumptions: { orderBy: { recordedAt: "desc" }, take: 100 },
    },
  });
  if (!bag) throw new AppError(404, "Bag not found");
  return bag;
}

export async function updateBag(farmId: string, bagId: string, data: z.infer<typeof updateBagSchema>, userId?: string) {
  const bag = await prisma.foodBag.findFirst({ where: { id: bagId, farmId } });
  if (!bag) throw new AppError(404, "Bag not found");

  const updateData: Record<string, unknown> = {};
  if (data.status) updateData.status = data.status;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.status === FoodBagStatus.OPEN && !bag.openedAt) updateData.openedAt = new Date();
  if (data.status === FoodBagStatus.EMPTY && !bag.emptyAt) updateData.emptyAt = new Date();

  // Mover una bolsa sellada traslada también su unidad de stock entre almacenes.
  if (data.warehouseId && data.warehouseId !== bag.warehouseId) {
    const fromId = bag.warehouseId;
    return prisma.$transaction(async (tx) => {
      const target = await resolveWarehouse(tx, farmId, data.warehouseId);
      if (bag.status === FoodBagStatus.SEALED && fromId) {
        const outBalance = await applyStockDelta(tx, { farmId, warehouseId: fromId, itemId: bag.itemId, delta: -1, allowNegative: true });
        const inBalance = await applyStockDelta(tx, { farmId, warehouseId: target.id, itemId: bag.itemId, delta: 1, allowNegative: true });
        const common = { farmId, itemId: bag.itemId, userId: userId ?? null, quantity: 1, notes: `Bolsa #${bag.bagNumber} trasladada` };
        await tx.inventoryMovement.create({
          data: { ...common, type: MovementType.TRANSFER_OUT, warehouseId: fromId, targetWarehouseId: target.id, balanceAfter: outBalance },
        });
        await tx.inventoryMovement.create({
          data: { ...common, type: MovementType.TRANSFER_IN, warehouseId: target.id, targetWarehouseId: fromId, balanceAfter: inBalance },
        });
      }
      return tx.foodBag.update({ where: { id: bagId }, data: { ...updateData, warehouseId: target.id } });
    });
  }

  const updated = await prisma.foodBag.update({ where: { id: bagId }, data: updateData });
  if (data.status === FoodBagStatus.EMPTY && bag.status !== FoodBagStatus.EMPTY) {
    await deductFoodStock(farmId, bag, userId ?? null, { kind: "empty" });
  }
  return updated;
}

/** Kg que quedan en cada bolsa (peso de la bolsa menos lo ya consumido). */
async function remainingKgByBag(bags: { id: string; weightKg: number }[]): Promise<Map<string, number>> {
  if (!bags.length) return new Map();
  const used = await prisma.foodConsumption.groupBy({
    by: ["bagId"],
    where: { bagId: { in: bags.map((b) => b.id) } },
    _sum: { quantityKg: true },
  });
  const usedMap = new Map(used.map((u) => [u.bagId, u._sum.quantityKg ?? 0]));
  return new Map(bags.map((b) => [b.id, Math.max(0, Math.round((b.weightKg - (usedMap.get(b.id) ?? 0)) * 100) / 100)]));
}

/** Tolerancia de balanza al vaciar una bolsa (la última porción puede pesar algo más). */
const BAG_TOLERANCE = 1.05;

export async function addConsumption(
  farmId: string,
  bagId: string,
  userId: string,
  data: z.infer<typeof addConsumptionSchema>,
) {
  const bag = await prisma.foodBag.findFirst({ where: { id: bagId, farmId } });
  if (!bag) throw new AppError(404, "Bolsa no encontrada", "BAG_NOT_FOUND");
  if (bag.status === FoodBagStatus.EMPTY) throw new AppError(400, "La bolsa ya está vacía", "BAG_EMPTY");

  if (data.penId) {
    const pen = await prisma.pen.findFirst({ where: { id: data.penId, farmId } });
    if (!pen) throw new AppError(400, "Corral no encontrado en esta granja", "PEN_NOT_FOUND");
  }

  if (data.batchId) {
    const batch = await prisma.animalBatch.findFirst({ where: { id: data.batchId, farmId } });
    if (!batch) throw new AppError(400, "Lote no encontrado en esta granja", "BATCH_NOT_FOUND");
    if (batch.status !== "ACTIVE") throw new AppError(409, `El lote ${batch.code} no está activo`, "BATCH_NOT_ACTIVE");
  }

  const { recordedAt, ...rest } = data;
  const when = recordedAt ? new Date(recordedAt) : new Date();
  if (when.getTime() > Date.now() + 5 * 60 * 1000) {
    throw new AppError(400, "La fecha del consumo no puede ser futura", "FUTURE_DATE");
  }

  const remaining = (await remainingKgByBag([bag])).get(bag.id) ?? 0;
  if (data.quantityKg > remaining * BAG_TOLERANCE + 0.01) {
    throw new AppError(400, `A la bolsa #${bag.bagNumber} le quedan ${remaining} kg`, "BAG_INSUFFICIENT");
  }
  const emptiesBag = data.quantityKg >= remaining - 0.01;

  const consumption = await prisma.$transaction(async (tx) => {
    const row = await tx.foodConsumption.create({
      data: { farmId, bagId, userId, recordedAt: when, ...rest },
    });
    await tx.foodBag.update({
      where: { id: bagId },
      data: emptiesBag
        ? { status: FoodBagStatus.EMPTY, emptyAt: new Date(), ...(bag.openedAt ? {} : { openedAt: when }) }
        : bag.status === FoodBagStatus.SEALED
          ? { status: FoodBagStatus.OPEN, openedAt: when }
          : {},
    });
    return row;
  });

  await deductFoodStock(farmId, bag, userId, { kind: "consumption", quantityKg: data.quantityKg, recordedAt: consumption.recordedAt });
  if (emptiesBag) await deductFoodStock(farmId, bag, userId, { kind: "empty" });

  if (data.penId) {
    const mothersInPen = await prisma.animal.findMany({
      where: { penId: data.penId, farmId, type: AnimalType.MOTHER, status: "ALIVE" },
      select: { id: true },
    });
    // Link consumption to active cycle only when there's a single mother in the pen
    if (mothersInPen.length === 1) {
      const cycleId = await getActiveCycleId(farmId, mothersInPen[0].id);
      if (cycleId) {
        await prisma.foodConsumption.update({ where: { id: consumption.id }, data: { cycleId } });
      }
    }
    const itemInfo = await prisma.inventoryItem.findUnique({ where: { id: bag.itemId }, select: { name: true } });
    await Promise.all(
      mothersInPen.map((m) =>
        logActivity(prisma, {
          farmId,
          animalId: m.id,
          action: "FOOD_GIVEN",
          userId,
          details: {
            quantityKg: data.quantityKg,
            itemName: itemInfo?.name ?? null,
            bagNumber: bag.bagNumber,
          },
          recordedAt: data.recordedAt ? new Date(data.recordedAt) : new Date(),
        }),
      ),
    );
  }

  return consumption;
}

export async function listConsumptions(farmId: string, query: z.infer<typeof listConsumptionsQuerySchema>) {
  const where: Record<string, unknown> = { farmId };
  if (query.bagId) where.bagId = query.bagId;
  if (query.penId) where.penId = query.penId;
  if (query.date) {
    const start = new Date(`${query.date}T00:00:00.000Z`);
    const end   = new Date(`${query.date}T23:59:59.999Z`);
    where.recordedAt = { gte: start, lte: end };
  }
  return prisma.foodConsumption.findMany({
    where,
    include: {
      bag: { select: { id: true, bagNumber: true, item: { select: { id: true, name: true } } } },
      pen: { select: { id: true, code: true } },
    },
    orderBy: { recordedAt: "desc" },
    take: 200,
  });
}

export async function getStockProjection(farmId: string) {
  const activeBags = await prisma.foodBag.findMany({
    where: { farmId, status: { not: FoodBagStatus.EMPTY } },
    include: { item: { select: { id: true, name: true, unit: true } }, warehouse: { select: { id: true, name: true } } },
  });

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentConsumptions = await prisma.foodConsumption.groupBy({
    by: ["bagId"],
    where: { farmId, recordedAt: { gte: sevenDaysAgo } },
    _sum: { quantityKg: true },
  });

  const consumptionByBag = new Map(recentConsumptions.map((c) => [c.bagId, c._sum.quantityKg ?? 0]));
  const remainingByBag = await remainingKgByBag(activeBags);

  return activeBags.map((bag) => {
    const weeklyKg = consumptionByBag.get(bag.id) ?? 0;
    const dailyKg = weeklyKg / 7;
    const remainingKg = remainingByBag.get(bag.id) ?? bag.weightKg;
    const daysRemaining = dailyKg > 0 ? Math.floor(remainingKg / dailyKg) : null;
    return {
      bagId: bag.id,
      bagNumber: bag.bagNumber,
      item: bag.item,
      warehouse: bag.warehouse,
      status: bag.status,
      weightKg: bag.weightKg,
      remainingKg,
      dailyConsumptionKg: Math.round(dailyKg * 100) / 100,
      estimatedDaysRemaining: daysRemaining,
    };
  });
}
