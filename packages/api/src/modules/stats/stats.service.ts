import { prisma, CycleStatus, BatchStatus, type AlertType } from "@greeet/database";

export async function getFarmStats(farmId: string, alertTypes: AlertType[]) {
  const [
    totalMothers,
    gestating,
    lactating,
    openCycles,
    nurseryBatches,
    rearingBatches,
    growingBatches,
    finishingBatches,
    unreadAlerts,
  ] = await Promise.all([
    prisma.animal.count({ where: { farmId, type: "MOTHER", status: "ALIVE" } }),
    prisma.reproductiveCycle.count({ where: { farmId, status: CycleStatus.GESTATING } }),
    prisma.reproductiveCycle.count({ where: { farmId, status: CycleStatus.LACTATING } }),
    prisma.reproductiveCycle.count({ where: { farmId, status: CycleStatus.OPEN } }),
    prisma.animalBatch.count({ where: { farmId, status: BatchStatus.ACTIVE, environment: { type: "NURSERY" } } }),
    prisma.animalBatch.count({ where: { farmId, status: BatchStatus.ACTIVE, environment: { type: "REARING" } } }),
    prisma.animalBatch.count({ where: { farmId, status: BatchStatus.ACTIVE, environment: { type: "GROWING" } } }),
    prisma.animalBatch.count({ where: { farmId, status: BatchStatus.ACTIVE, environment: { type: "FINISHING" } } }),
    prisma.alert.count({ where: { farmId, isRead: false, type: { in: alertTypes } } }),
  ]);

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);

  const [recentDeaths, totalBoars, batchDeathLogs] = await Promise.all([
    prisma.animalActivityLog.count({
      where: { farmId, action: "STATUS_CHANGE", recordedAt: { gte: cutoff }, details: { path: ["to"], equals: "DEAD" } },
    }),
    prisma.animal.count({ where: { farmId, type: "BOAR", status: "ALIVE" } }),
    prisma.batchActivityLog.findMany({
      where: { farmId, action: "QUANTITY_UPDATED", recordedAt: { gte: cutoff }, details: { path: ["reason"], equals: "MORTALITY" } },
      select: { details: true },
    }),
  ]);
  // Bajas de lotes (lechones/engorde): cada registro guarda cuántas cabezas murieron.
  const batchDeaths = batchDeathLogs.reduce((s, l) => s + Number((l.details as { count?: number } | null)?.count ?? 0), 0);

  return {
    animals: {
      totalMothers,
      gestating,
      lactating,
      open: openCycles,
      totalBoars,
    },
    batches: {
      nursery: nurseryBatches,
      rearing: rearingBatches,
      growing: growingBatches,
      finishing: finishingBatches,
      total: nurseryBatches + rearingBatches + growingBatches + finishingBatches,
    },
    alerts: {
      unread: unreadAlerts,
    },
    mortality: {
      last30d: recentDeaths + batchDeaths,
      animalsLast30d: recentDeaths,
      batchHeadsLast30d: batchDeaths,
    },
  };
}
