import { prisma, FoodBagStatus, AnimalType, MovementType } from "@greeet/database";
import { applyStockDelta, getDefaultWarehouse, resolveWarehouse } from "../../warehouses/services/stock.service.js";
import { assertWarehouseAllowed } from "../../warehouses/services/access.service.js";
import { bagStock, isWeightUnit } from "../../warehouses/lib/bags.js";
import { remainingKgByBag } from "../../warehouses/services/bags.service.js";
import { addPortions, consumeLots } from "../../inventory/services/lots.service.js";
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

/**
 * Con foodStockMode = DEDUCT_ON_CONSUMPTION el alimento también descuenta stock del insumo, en el almacén de la bolsa:
 * si el insumo se mide en peso (kg, qq…), cada consumo resta lo suyo; si se mide por bolsa/saco, se resta 1 cuando la bolsa se vacía.
 * Nunca bloquea la alimentación por falta de stock (permite negativo, que queda visible en el kardex).
 */
async function deductFoodStock(
  farmId: string,
  bag: { id: string; itemId: string; warehouseId: string | null; bagNumber: number },
  userId: string | null,
  /** `leftKg`: lo que quedaba al marcarla vacía a mano (sale del stock: ya no está). */
  event: { kind: "consumption"; quantityKg: number; recordedAt: Date } | { kind: "empty"; leftKg: number },
) {
  const settings = await getInventorySettings(farmId);
  if (settings.foodStockMode !== "DEDUCT_ON_CONSUMPTION") return;
  const item = await prisma.inventoryItem.findUnique({ where: { id: bag.itemId }, select: { unit: true } });
  if (!item) return;
  const byWeight = isWeightUnit(item.unit);
  if (event.kind === "consumption" && !byWeight) return;
  const quantity = bagStock(item.unit, event.kind === "consumption" ? event.quantityKg : event.leftKg);
  if (quantity <= 0) return;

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
  const where: Record<string, unknown> = { farmId, transferId: null };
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
  if (!bag) throw new AppError(404, "Bolsa no encontrada", "BAG_NOT_FOUND");
  return bag;
}

export async function updateBag(farmId: string, bagId: string, data: z.infer<typeof updateBagSchema>, userId?: string) {
  const bag = await prisma.foodBag.findFirst({ where: { id: bagId, farmId } });
  if (!bag) throw new AppError(404, "Bolsa no encontrada", "BAG_NOT_FOUND");
  if (bag.transferId) throw new AppError(409, "La bolsa está en camino: primero hay que recibir la transferencia", "BAG_IN_TRANSIT");

  const updateData: Record<string, unknown> = {};
  if (data.status) updateData.status = data.status;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.status === FoodBagStatus.OPEN && !bag.openedAt) updateData.openedAt = new Date();
  if (data.status === FoodBagStatus.EMPTY && !bag.emptyAt) updateData.emptyAt = new Date();

  // Mover una bolsa traslada también lo que representa en el stock: sus kg, o una unidad si el insumo se cuenta por bolsa.
  if (data.warehouseId && data.warehouseId !== bag.warehouseId) {
    const fromId = bag.warehouseId;
    const settings = await getInventorySettings(farmId);
    return prisma.$transaction(async (tx) => {
      const target = await resolveWarehouse(tx, farmId, data.warehouseId);
      if (fromId && userId) await assertWarehouseAllowed(tx, farmId, userId, fromId, settings);
      // Reservar la bolsa primero: dos personas no pueden moverla a la vez.
      const claimed = await tx.foodBag.updateMany({
        where: { id: bagId, warehouseId: fromId, transferId: null, status: bag.status },
        data: { ...updateData, warehouseId: target.id },
      });
      if (claimed.count === 0) throw new AppError(409, "La bolsa cambió mientras la movías; revisa y vuelve a intentar", "BAG_CHANGED");
      if (bag.status !== FoodBagStatus.EMPTY && fromId) {
        const item = await tx.inventoryItem.findUniqueOrThrow({ where: { id: bag.itemId }, select: { unit: true } });
        // Si el consumo no descuenta stock, la bolsa sigue valiendo su peso completo.
        const leftKg = settings.foodStockMode === "BAGS_ONLY" ? bag.weightKg : ((await remainingKgByBag([bag], tx)).get(bag.id) ?? 0);
        const quantity = bagStock(item.unit, leftKg);
        if (quantity > 0) {
          const { lotNumber, detail } = await consumeLots(tx, { itemId: bag.itemId, warehouseId: fromId, quantity, at: new Date(), treatment: false });
          const outBalance = await applyStockDelta(tx, { farmId, warehouseId: fromId, itemId: bag.itemId, delta: -quantity, allowNegative: true });
          const inBalance = await applyStockDelta(tx, { farmId, warehouseId: target.id, itemId: bag.itemId, delta: quantity, allowNegative: true });
          await addPortions(tx, { farmId, itemId: bag.itemId, warehouseId: target.id }, detail);
          const common = { farmId, itemId: bag.itemId, userId: userId ?? null, quantity, lotNumber, notes: `Bolsa #${bag.bagNumber} trasladada` };
          await tx.inventoryMovement.create({
            data: { ...common, type: MovementType.TRANSFER_OUT, warehouseId: fromId, targetWarehouseId: target.id, balanceAfter: outBalance },
          });
          await tx.inventoryMovement.create({
            data: { ...common, type: MovementType.TRANSFER_IN, warehouseId: target.id, targetWarehouseId: fromId, balanceAfter: inBalance },
          });
        }
      }
      return tx.foodBag.findUniqueOrThrow({ where: { id: bagId } });
    });
  }

  if (data.status === FoodBagStatus.EMPTY && bag.status !== FoodBagStatus.EMPTY) {
    const leftKg = (await remainingKgByBag([bag])).get(bag.id) ?? 0;
    const closed = await prisma.foodBag.updateMany({ where: { id: bagId, status: { not: FoodBagStatus.EMPTY } }, data: updateData });
    // Con dos toques seguidos solo el primero descuenta.
    if (closed.count > 0) await deductFoodStock(farmId, bag, userId ?? null, { kind: "empty", leftKg });
    return prisma.foodBag.findUniqueOrThrow({ where: { id: bagId } });
  }
  return prisma.foodBag.update({ where: { id: bagId }, data: updateData });
}

/** Tolerancia de balanza al vaciar una bolsa (la última porción puede pesar algo más). */
const BAG_TOLERANCE = 1.05;

async function isWeightItem(itemId: string) {
  const item = await prisma.inventoryItem.findUnique({ where: { id: itemId }, select: { unit: true } });
  return !!item && isWeightUnit(item.unit);
}

export async function addConsumption(
  farmId: string,
  bagId: string,
  userId: string,
  data: z.infer<typeof addConsumptionSchema>,
) {
  const bag = await prisma.foodBag.findFirst({ where: { id: bagId, farmId } });
  if (!bag) throw new AppError(404, "Bolsa no encontrada", "BAG_NOT_FOUND");
  if (bag.status === FoodBagStatus.EMPTY) throw new AppError(400, "La bolsa ya está vacía", "BAG_EMPTY");
  if (bag.transferId) throw new AppError(409, "La bolsa está en camino: primero hay que recibir la transferencia", "BAG_IN_TRANSIT");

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

  // La última porción descuenta justo lo que quedaba (aunque pese algo más o algo menos): así stock y bolsas terminan iguales.
  if (await isWeightItem(bag.itemId)) {
    await deductFoodStock(farmId, bag, userId, { kind: "consumption", quantityKg: emptiesBag ? remaining : data.quantityKg, recordedAt: consumption.recordedAt });
  } else if (emptiesBag) {
    await deductFoodStock(farmId, bag, userId, { kind: "empty", leftKg: remaining });
  }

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
    where: { farmId, transferId: null, status: { not: FoodBagStatus.EMPTY } },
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
