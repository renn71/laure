import { fmtQty } from "../../../lib/format.js";
import { prisma, AlertType, AlertSeverity, AnimalType, BatchStatus, CycleStatus, EnvironmentType } from "@greeet/database";
import { getProductionSettings } from "../../../lib/production-settings.js";
import { getFarmFeatures } from "../../../core/farm-features.js";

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

/** Días antes del vencimiento en que se avisa de un lote de insumo. */
const LOT_EXPIRY_LEAD_DAYS = 30;

export type NewAlert = { id: string; type: AlertType; severity: AlertSeverity; message: string };

// ── Auto-generation ───────────────────────────────────────────────────────────

export async function generateAlerts(farmId: string): Promise<NewAlert[]> {
  const now = new Date();
  const settings = await getProductionSettings(farmId);
  // Lo apagado no genera avisos; al quedar la lista vacía, los pendientes se dan por resueltos.
  const { modules, state } = await getFarmFeatures(farmId);
  const has = (m: string) => modules.includes(m);
  const maxStayDays: Partial<Record<EnvironmentType, number>> = settings.maxStayDays;
  const created: NewAlert[] = [];
  const createAlert = async (args: Parameters<typeof prisma.alert.create>[0]) => {
    const a = await prisma.alert.create(args);
    created.push({ id: a.id, type: a.type, severity: a.severity, message: a.message });
    return a;
  };

  // 1. PARTO_INMINENTE: gestating cycles with expectedFarrowDate ≤ today+5d
  const soon = new Date(now);
  soon.setDate(soon.getDate() + 5);

  const gestating = !has("animals") ? [] : await prisma.reproductiveCycle.findMany({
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
      await createAlert({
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

  // 2. DESTETE_URGENTE: lactancias que superaron el límite de la granja
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - settings.weaningUrgentDays);

  const overdue = !has("animals") ? [] : await prisma.reproductiveCycle.findMany({
    where: {
      farmId,
      status: CycleStatus.LACTATING,
      actualFarrowDate: { lte: cutoff },
    },
    select: { id: true, motherAnimalId: true, actualFarrowDate: true },
  });

  for (const c of overdue) {
    const daysOver = c.actualFarrowDate
      ? Math.floor((now.getTime() - c.actualFarrowDate.getTime()) / 86400000) - settings.weaningUrgentDays
      : 0;
    const existing = await prisma.alert.findFirst({
      where: { farmId, type: AlertType.DESTETE_URGENTE, animalId: c.motherAnimalId, isRead: false },
    });
    if (!existing) {
      await createAlert({
        data: {
          farmId,
          type: AlertType.DESTETE_URGENTE,
          severity: daysOver >= 7 ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
          animalId: c.motherAnimalId,
          message: `Lactancia con ${settings.weaningUrgentDays + daysOver} días — destete urgente`,
        },
      });
    }
  }

  // 3. LOTE_LISTO: lotes en engorde que alcanzaron el peso mínimo de venta
  const readyBatches = !has("batches") ? [] : await prisma.animalBatch.findMany({
    where: {
      farmId,
      status: BatchStatus.ACTIVE,
      currentQuantity: { gt: 0 },
      penId: { not: null },
      avgCurrentWeightKg: { gte: settings.saleWeightKg },
      environment: { type: EnvironmentType.FINISHING },
    },
    select: { code: true, penId: true, currentQuantity: true, avgCurrentWeightKg: true },
  });

  for (const b of readyBatches) {
    const existing = await prisma.alert.findFirst({
      where: { farmId, type: AlertType.LOTE_LISTO, penId: b.penId, isRead: false },
    });
    if (!existing) {
      await createAlert({
        data: {
          farmId,
          type: AlertType.LOTE_LISTO,
          severity: AlertSeverity.LOW,
          penId: b.penId,
          message: `Lote ${b.code} listo para venta: ${b.currentQuantity} cabezas, ${b.avgCurrentWeightKg?.toFixed(1)} kg promedio`,
        },
      });
    }
  }

  const readyPenIds = readyBatches.map((b) => b.penId!);
  await prisma.alert.updateMany({
    where: {
      farmId,
      type: AlertType.LOTE_LISTO,
      isRead: false,
      ...(readyPenIds.length > 0 ? { penId: { notIn: readyPenIds } } : {}),
    },
    data: { isRead: true, resolvedAt: now },
  });

  // 4. STOCK_LOW: inventory items where currentStock <= minStock
  const lowItems = !has("warehouse") ? [] : await prisma.inventoryItem.findMany({
    where: { farmId, minStock: { not: null } },
    select: { id: true, name: true, stock: true, minStock: true },
  });

  for (const item of lowItems) {
    if (item.minStock !== null && item.stock <= item.minStock) {
      const existing = await prisma.alert.findFirst({
        where: { farmId, type: AlertType.STOCK_LOW, message: { contains: item.name }, isRead: false },
      });
      if (!existing) {
        await createAlert({
          data: {
            farmId,
            type: AlertType.STOCK_LOW,
            severity: item.stock === 0 ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
            message: `${item.name}: stock bajo (${fmtQty(item.stock)} restantes, mínimo ${fmtQty(item.minStock)})`,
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

  // 5. MADRE_VACIA: madres vivas sin ciclo productivo (días no productivos)
  const dayMs = 86400000;
  const mothers = !has("animals") ? [] : await prisma.animal.findMany({
    where: { farmId, type: AnimalType.MOTHER, status: "ALIVE" },
    select: {
      id: true,
      earTag: true,
      createdAt: true,
      birthDate: true,
      penId: true,
      pen: { select: { barn: { select: { environment: { select: { type: true } } } } } },
      reproductiveCycles: {
        orderBy: { cycleNumber: "desc" },
        take: 1,
        select: { status: true, createdAt: true, weaningDate: true, updatedAt: true, serviceDate: true, failureDate: true },
      },
    },
  });

  const idleMotherIds: string[] = [];
  for (const m of mothers) {
    if (m.pen?.barn.environment.type === EnvironmentType.QUARANTINE) continue;
    const last = m.reproductiveCycles[0];
    let idleSince: Date | null = null;
    // Primeriza: cuenta desde que alcanza la edad de primer servicio, no desde que se registró.
    const giltSince = !last && m.birthDate ? new Date(m.birthDate.getTime() + settings.giltServiceAgeDays * dayMs) : null;
    if (giltSince && giltSince > now) continue;
    if (!last) idleSince = giltSince && giltSince > m.createdAt ? giltSince : m.createdAt;
    else if (last.status === CycleStatus.WEANED) idleSince = last.weaningDate ?? last.updatedAt;
    else if (last.status === CycleStatus.FAILED) idleSince = last.failureDate ?? last.updatedAt;
    else if (last.status === CycleStatus.OPEN && !last.serviceDate) idleSince = last.createdAt;
    if (!idleSince) continue;
    const idleDays = Math.floor((now.getTime() - idleSince.getTime()) / dayMs);
    if (idleDays < settings.idleMotherDays) continue;

    idleMotherIds.push(m.id);
    const existing = await prisma.alert.findFirst({
      where: { farmId, type: AlertType.MADRE_VACIA, animalId: m.id, isRead: false },
    });
    if (!existing) {
      await createAlert({
        data: {
          farmId,
          type: AlertType.MADRE_VACIA,
          severity: idleDays >= 21 ? AlertSeverity.MEDIUM : AlertSeverity.LOW,
          animalId: m.id,
          penId: m.penId,
          message: giltSince
            ? `Primeriza ${m.earTag} en edad de primer servicio, sin servir hace ${idleDays} días`
            : `Madre ${m.earTag} sin servicio hace ${idleDays} días — programar servicio`,
        },
      });
    }
  }
  await prisma.alert.updateMany({
    where: {
      farmId,
      type: AlertType.MADRE_VACIA,
      isRead: false,
      ...(idleMotherIds.length > 0 ? { animalId: { notIn: idleMotherIds } } : {}),
    },
    data: { isRead: true, resolvedAt: now },
  });

  // 6. LOTE_ESTANCIA: lote que superó el tiempo estándar en su sección
  const activeBatches = !has("batches") ? [] : await prisma.animalBatch.findMany({
    where: { farmId, status: BatchStatus.ACTIVE, currentQuantity: { gt: 0 } },
    select: { id: true, code: true, entryDate: true, penId: true, environment: { select: { type: true } } },
  });
  const overstayCodes: string[] = [];
  for (const b of activeBatches) {
    const limit = maxStayDays[b.environment.type];
    if (!limit) continue;
    const days = Math.floor((now.getTime() - b.entryDate.getTime()) / dayMs);
    if (days <= limit) continue;
    overstayCodes.push(b.code);
    const existing = await prisma.alert.findFirst({
      where: { farmId, type: AlertType.LOTE_ESTANCIA, message: { startsWith: `Lote ${b.code} ` }, isRead: false },
    });
    if (!existing) {
      await createAlert({
        data: {
          farmId,
          type: AlertType.LOTE_ESTANCIA,
          severity: days > limit + 14 ? AlertSeverity.MEDIUM : AlertSeverity.LOW,
          penId: b.penId,
          message: `Lote ${b.code} lleva ${days} días en la sección (estándar ${limit}) — transferir o vender`,
        },
      });
    }
  }
  const staleStay = await prisma.alert.findMany({
    where: { farmId, type: AlertType.LOTE_ESTANCIA, isRead: false },
    select: { id: true, message: true },
  });
  const staleIds = staleStay
    .filter((a) => !overstayCodes.some((c) => a.message.startsWith(`Lote ${c} `)))
    .map((a) => a.id);
  if (staleIds.length > 0) {
    await prisma.alert.updateMany({ where: { id: { in: staleIds } }, data: { isRead: true, resolvedAt: now } });
  }

  // 7. LOT_EXPIRING: lotes de medicamento o insumo vencidos o por vencer
  const lots = !state.lots ? [] : await prisma.inventoryLot.findMany({
    where: { farmId, closedAt: null, expiresAt: { lte: new Date(now.getTime() + LOT_EXPIRY_LEAD_DAYS * dayMs) } },
    select: { lotNumber: true, expiresAt: true, item: { select: { name: true } } },
  });
  const lotPrefixes: string[] = [];
  for (const l of lots) {
    const prefix = `${l.item.name} lote ${l.lotNumber}:`;
    lotPrefixes.push(prefix);
    const expired = l.expiresAt < now;
    const message = `${prefix} ${expired ? "vencido el" : "vence el"} ${l.expiresAt.toISOString().slice(0, 10)}`;
    const existing = await prisma.alert.findFirst({ where: { farmId, type: AlertType.LOT_EXPIRING, message, isRead: false } });
    if (!existing) {
      await createAlert({
        data: { farmId, type: AlertType.LOT_EXPIRING, severity: expired ? AlertSeverity.HIGH : AlertSeverity.MEDIUM, message },
      });
    }
  }
  const lotAlerts = await prisma.alert.findMany({
    where: { farmId, type: AlertType.LOT_EXPIRING, isRead: false },
    select: { id: true, message: true },
  });
  const goneIds = lotAlerts.filter((a) => !lotPrefixes.some((p) => a.message.startsWith(p))).map((a) => a.id);
  if (goneIds.length > 0) {
    await prisma.alert.updateMany({ where: { id: { in: goneIds } }, data: { isRead: true, resolvedAt: now } });
  }

  return created;
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function listAlerts(farmId: string, types: AlertType[], isRead?: boolean) {
  await generateAlerts(farmId).catch(() => {/* non-fatal */});

  const where: Record<string, unknown> = { farmId, type: { in: types } };
  if (isRead !== undefined) where.isRead = isRead;

  return prisma.alert.findMany({
    where,
    include: { pen: penSel, animal: animSel },
    orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function markAlertRead(farmId: string, id: string, types: AlertType[]) {
  const existing = await prisma.alert.findFirst({ where: { id, farmId, type: { in: types } } });
  if (!existing) return null;
  return prisma.alert.update({ where: { id }, data: { isRead: true, resolvedAt: new Date() } });
}
