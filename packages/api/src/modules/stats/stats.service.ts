import { prisma, CycleStatus, BatchStatus } from "@greeet/database";

export async function getFarmStats(farmId: string) {
  const [
    totalMothers,
    gestating,
    lactating,
    openCycles,
    nurseryBatches,
    rearingBatches,
    finishingBatches,
    unreadAlerts,
  ] = await Promise.all([
    prisma.animal.count({ where: { farmId, type: "MOTHER", status: "ALIVE" } }),
    prisma.reproductiveCycle.count({ where: { farmId, status: CycleStatus.GESTATING } }),
    prisma.reproductiveCycle.count({ where: { farmId, status: CycleStatus.LACTATING } }),
    prisma.reproductiveCycle.count({ where: { farmId, status: CycleStatus.OPEN } }),
    prisma.animalBatch.count({ where: { farmId, status: BatchStatus.ACTIVE, environment: { type: "NURSERY" } } }),
    prisma.animalBatch.count({ where: { farmId, status: BatchStatus.ACTIVE, environment: { type: "REARING" } } }),
    prisma.animalBatch.count({ where: { farmId, status: BatchStatus.ACTIVE, environment: { type: "FINISHING" } } }),
    prisma.alert.count({ where: { farmId, isRead: false } }),
  ]);

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);

  const [recentDeaths, totalBoars] = await Promise.all([
    prisma.animalActivityLog.count({
      where: { farmId, action: "STATUS_CHANGE", recordedAt: { gte: cutoff }, details: { path: ["status"], equals: "DEAD" } },
    }),
    prisma.animal.count({ where: { farmId, type: "BOAR", status: "ALIVE" } }),
  ]);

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
      finishing: finishingBatches,
      total: nurseryBatches + rearingBatches + finishingBatches,
    },
    alerts: {
      unread: unreadAlerts,
    },
    mortality: {
      last30d: recentDeaths,
    },
  };
}
