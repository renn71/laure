import { prisma, FoodBagStatus, AnimalType } from "@greeet/database";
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

export async function listBags(farmId: string, query: z.infer<typeof listBagsQuerySchema>) {
  const where: Record<string, unknown> = { farmId };
  if (query.status) where.status = query.status;
  if (query.itemId) where.itemId = query.itemId;
  return prisma.foodBag.findMany({
    where,
    include: { item: { select: { id: true, name: true, unit: true } } },
    orderBy: [{ itemId: "asc" }, { bagNumber: "asc" }],
  });
}

export async function getBag(farmId: string, bagId: string) {
  const bag = await prisma.foodBag.findFirst({
    where: { id: bagId, farmId },
    include: {
      item: { select: { id: true, name: true, unit: true } },
      consumptions: { orderBy: { recordedAt: "desc" }, take: 100 },
    },
  });
  if (!bag) throw new AppError(404, "Bag not found");
  return bag;
}

export async function updateBag(farmId: string, bagId: string, data: z.infer<typeof updateBagSchema>) {
  const bag = await prisma.foodBag.findFirst({ where: { id: bagId, farmId } });
  if (!bag) throw new AppError(404, "Bag not found");

  const updateData: Record<string, unknown> = { status: data.status };
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.status === FoodBagStatus.OPEN && !bag.openedAt) updateData.openedAt = new Date();
  if (data.status === FoodBagStatus.EMPTY && !bag.emptyAt) updateData.emptyAt = new Date();

  return prisma.foodBag.update({ where: { id: bagId }, data: updateData });
}

export async function addConsumption(
  farmId: string,
  bagId: string,
  userId: string,
  data: z.infer<typeof addConsumptionSchema>,
) {
  const bag = await prisma.foodBag.findFirst({ where: { id: bagId, farmId } });
  if (!bag) throw new AppError(404, "Bag not found");
  if (bag.status === FoodBagStatus.EMPTY) throw new AppError(400, "Bag is already empty");

  if (data.penId) {
    const pen = await prisma.pen.findFirst({ where: { id: data.penId, farmId } });
    if (!pen) throw new AppError(400, "Pen not found in this farm");
  }

  if (data.batchId) {
    const batch = await prisma.animalBatch.findFirst({ where: { id: data.batchId, farmId } });
    if (!batch) throw new AppError(400, "Batch not found in this farm");
  }

  const { recordedAt, ...rest } = data;

  const consumption = await prisma.foodConsumption.create({
    data: {
      farmId,
      bagId,
      userId,
      recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
      ...rest,
    },
  });

  if (bag.status === FoodBagStatus.SEALED) {
    await prisma.foodBag.update({ where: { id: bagId }, data: { status: FoodBagStatus.OPEN, openedAt: new Date() } });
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
    where: { farmId, status: { not: FoodBagStatus.EMPTY } },
    include: { item: { select: { id: true, name: true, unit: true } } },
  });

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentConsumptions = await prisma.foodConsumption.groupBy({
    by: ["bagId"],
    where: { farmId, recordedAt: { gte: sevenDaysAgo } },
    _sum: { quantityKg: true },
  });

  const consumptionByBag = new Map(recentConsumptions.map((c) => [c.bagId, c._sum.quantityKg ?? 0]));

  return activeBags.map((bag) => {
    const weeklyKg = consumptionByBag.get(bag.id) ?? 0;
    const dailyKg = weeklyKg / 7;
    const daysRemaining = dailyKg > 0 ? Math.floor(bag.weightKg / dailyKg) : null;
    return {
      bagId: bag.id,
      bagNumber: bag.bagNumber,
      item: bag.item,
      status: bag.status,
      weightKg: bag.weightKg,
      dailyConsumptionKg: Math.round(dailyKg * 100) / 100,
      estimatedDaysRemaining: daysRemaining,
    };
  });
}
