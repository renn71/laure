import { prisma, AlertType, AlertSeverity, CycleStatus } from "@greeet/database";

const penLocationSel = {
  id: true,
  code: true,
  barnId: true,
  barn: { select: { environmentId: true, environment: { select: { type: true } } } },
} as const;

const penSel  = { select: penLocationSel } as const;
const animSel = {
  select: { id: true, earTag: true, penId: true, pen: { select: penLocationSel } },
} as const;

// ── Auto-generation ───────────────────────────────────────────────────────────

async function generateAlerts(farmId: string): Promise<void> {
  const now = new Date();

  // 1. PARTO_INMINENTE: gestating cycles with expectedFarrowDate ≤ today+5d
  const soon = new Date(now);
  soon.setDate(soon.getDate() + 5);

  const gestating = await prisma.reproductiveCycle.findMany({
    where: {
      farmId,
      status: CycleStatus.GESTATING,
      expectedFarrowDate: { lte: soon },
    },
    select: { id: true, motherAnimalId: true, expectedFarrowDate: true },
  });

  for (const c of gestating) {
    const daysLeft = c.expectedFarrowDate
      ? Math.ceil((c.expectedFarrowDate.getTime() - now.getTime()) / 86400000)
      : 0;
    const existing = await prisma.alert.findFirst({
      where: { farmId, type: AlertType.PARTO_INMINENTE, animalId: c.motherAnimalId, isRead: false },
    });
    if (!existing) {
      await prisma.alert.create({
        data: {
          farmId,
          type: AlertType.PARTO_INMINENTE,
          severity: daysLeft <= 2 ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
          animalId: c.motherAnimalId,
          message: daysLeft <= 0
            ? `Parto retrasado (fecha esperada ya pasó)`
            : `Parto en ${daysLeft} día${daysLeft === 1 ? "" : "s"}`,
        },
      });
    }
  }

  // 2. DESTETE_URGENTE: lactating cycles where actualFarrowDate < today-28d
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 28);

  const overdue = await prisma.reproductiveCycle.findMany({
    where: {
      farmId,
      status: CycleStatus.LACTATING,
      actualFarrowDate: { lte: cutoff },
    },
    select: { id: true, motherAnimalId: true, actualFarrowDate: true },
  });

  for (const c of overdue) {
    const daysOver = c.actualFarrowDate
      ? Math.floor((now.getTime() - c.actualFarrowDate.getTime()) / 86400000) - 28
      : 0;
    const existing = await prisma.alert.findFirst({
      where: { farmId, type: AlertType.DESTETE_URGENTE, animalId: c.motherAnimalId, isRead: false },
    });
    if (!existing) {
      await prisma.alert.create({
        data: {
          farmId,
          type: AlertType.DESTETE_URGENTE,
          severity: daysOver >= 7 ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
          animalId: c.motherAnimalId,
          message: `Lactancia con ${28 + daysOver} días — destete urgente`,
        },
      });
    }
  }

  // 3. STOCK_LOW: inventory items where currentStock <= minStock
  const lowItems = await prisma.inventoryItem.findMany({
    where: { farmId, minStock: { not: null } },
    select: { id: true, name: true, currentStock: true, minStock: true },
  });

  for (const item of lowItems) {
    if (item.minStock !== null && item.currentStock <= item.minStock) {
      const existing = await prisma.alert.findFirst({
        where: { farmId, type: AlertType.STOCK_LOW, message: { contains: item.name }, isRead: false },
      });
      if (!existing) {
        await prisma.alert.create({
          data: {
            farmId,
            type: AlertType.STOCK_LOW,
            severity: item.currentStock === 0 ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
            message: `${item.name}: stock bajo (${item.currentStock} restantes, mínimo ${item.minStock})`,
          },
        });
      }
    }
  }

  // Auto-resolve PARTO_INMINENTE for mothers no longer gestating
  const activeAnimalIds = gestating.map((c) => c.motherAnimalId);
  await prisma.alert.updateMany({
    where: {
      farmId,
      type: AlertType.PARTO_INMINENTE,
      isRead: false,
      ...(activeAnimalIds.length > 0
        ? { animalId: { notIn: activeAnimalIds } }
        : {}),
    },
    data: { isRead: true, resolvedAt: now },
  });

  // Auto-resolve DESTETE_URGENTE for mothers no longer overdue
  const overdueIds = overdue.map((c) => c.motherAnimalId);
  await prisma.alert.updateMany({
    where: {
      farmId,
      type: AlertType.DESTETE_URGENTE,
      isRead: false,
      ...(overdueIds.length > 0
        ? { animalId: { notIn: overdueIds } }
        : {}),
    },
    data: { isRead: true, resolvedAt: now },
  });
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function listAlerts(farmId: string, isRead?: boolean) {
  await generateAlerts(farmId).catch(() => {/* non-fatal */});

  const where: Record<string, unknown> = { farmId };
  if (isRead !== undefined) where.isRead = isRead;

  return prisma.alert.findMany({
    where,
    include: { pen: penSel, animal: animSel },
    orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function markAlertRead(farmId: string, id: string) {
  const existing = await prisma.alert.findFirst({ where: { id, farmId } });
  if (!existing) return null;
  return prisma.alert.update({ where: { id }, data: { isRead: true, resolvedAt: new Date() } });
}
