import { prisma, AlertType, AlertSeverity, AnimalType, BatchStatus, CycleStatus, EnvironmentType } from "@greeet/database";
import { getProductionSettings } from "../../../lib/production-settings.js";
import { getFarmFeatures } from "../../../core/farm-features.js";
import { lowStockAlerts } from "../../warehouses/services/stock.service.js";
import { planAlerts, type WantedAlert } from "../lib/plan-alerts.js";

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

/** Avisos que siguen en pie mientras dure lo que los causó: el sistema los crea, los actualiza y los cierra. */
const MANAGED_TYPES: AlertType[] = [
  AlertType.PARTO_INMINENTE,
  AlertType.DESTETE_URGENTE,
  AlertType.LOTE_LISTO,
  AlertType.STOCK_LOW,
  AlertType.MADRE_VACIA,
  AlertType.LOTE_ESTANCIA,
  AlertType.LOT_EXPIRING,
];

const DAY_MS = 86400000;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Avisos que corresponden hoy a la granja, según sus datos. */
async function currentAlerts(farmId: string, now: Date): Promise<WantedAlert[]> {
  const settings = await getProductionSettings(farmId);
  // Lo apagado no genera avisos; los pendientes de ese módulo se dan por resueltos.
  const { modules, state } = await getFarmFeatures(farmId);
  const has = (m: string) => modules.includes(m);
  const maxStayDays: Partial<Record<EnvironmentType, number>> = settings.maxStayDays;
  const wanted: WantedAlert[] = [];

  if (has("animals")) {
    // Partos esperados en los próximos 5 días o ya retrasados.
    const gestating = await prisma.reproductiveCycle.findMany({
      where: { farmId, status: CycleStatus.GESTATING, expectedFarrowDate: { lte: new Date(now.getTime() + 5 * DAY_MS) } },
      select: { motherAnimalId: true, expectedFarrowDate: true },
    });
    for (const c of gestating) {
      const daysLeft = Math.ceil((c.expectedFarrowDate!.getTime() - now.getTime()) / DAY_MS);
      wanted.push({
        type: AlertType.PARTO_INMINENTE,
        severity: daysLeft <= 2 ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
        animalId: c.motherAnimalId,
        message: daysLeft <= 0 ? "Parto retrasado (fecha esperada ya pasó)" : `Parto en ${plural(daysLeft, "día", "días")}`,
      });
    }

    // Lactancias que superaron el límite de la granja.
    const overdue = await prisma.reproductiveCycle.findMany({
      where: { farmId, status: CycleStatus.LACTATING, actualFarrowDate: { lte: new Date(now.getTime() - settings.weaningUrgentDays * DAY_MS) } },
      select: { motherAnimalId: true, actualFarrowDate: true },
    });
    for (const c of overdue) {
      const days = Math.floor((now.getTime() - c.actualFarrowDate!.getTime()) / DAY_MS);
      wanted.push({
        type: AlertType.DESTETE_URGENTE,
        severity: days - settings.weaningUrgentDays >= 7 ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
        animalId: c.motherAnimalId,
        message: `Lactancia con ${days} días — destete urgente`,
      });
    }

    // Madres vivas sin ciclo productivo (días no productivos).
    const mothers = await prisma.animal.findMany({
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
    for (const m of mothers) {
      if (m.pen?.barn.environment.type === EnvironmentType.QUARANTINE) continue;
      const last = m.reproductiveCycles[0];
      let idleSince: Date | null = null;
      // Primeriza: cuenta desde que alcanza la edad de primer servicio, no desde que se registró.
      const giltSince = !last && m.birthDate ? new Date(m.birthDate.getTime() + settings.giltServiceAgeDays * DAY_MS) : null;
      if (giltSince && giltSince > now) continue;
      if (!last) idleSince = giltSince && giltSince > m.createdAt ? giltSince : m.createdAt;
      else if (last.status === CycleStatus.WEANED) idleSince = last.weaningDate ?? last.updatedAt;
      else if (last.status === CycleStatus.FAILED) idleSince = last.failureDate ?? last.updatedAt;
      else if (last.status === CycleStatus.OPEN && !last.serviceDate) idleSince = last.createdAt;
      if (!idleSince) continue;
      const idleDays = Math.floor((now.getTime() - idleSince.getTime()) / DAY_MS);
      if (idleDays < settings.idleMotherDays) continue;
      wanted.push({
        type: AlertType.MADRE_VACIA,
        severity: idleDays >= 21 ? AlertSeverity.MEDIUM : AlertSeverity.LOW,
        animalId: m.id,
        penId: m.penId,
        message: giltSince
          ? `Primeriza ${m.earTag} en edad de primer servicio, sin servir hace ${idleDays} días`
          : `Madre ${m.earTag} sin servicio hace ${idleDays} días — programar servicio`,
      });
    }
  }

  if (has("batches")) {
    const batches = await prisma.animalBatch.findMany({
      where: { farmId, status: BatchStatus.ACTIVE, currentQuantity: { gt: 0 } },
      select: { code: true, entryDate: true, penId: true, currentQuantity: true, avgCurrentWeightKg: true, environment: { select: { type: true } } },
    });
    for (const b of batches) {
      const match = [`Lote ${b.code} `];
      // Engorde que alcanzó el peso mínimo de venta.
      if (b.environment.type === EnvironmentType.FINISHING && b.penId && (b.avgCurrentWeightKg ?? 0) >= settings.saleWeightKg) {
        wanted.push({
          type: AlertType.LOTE_LISTO,
          severity: AlertSeverity.LOW,
          penId: b.penId,
          match,
          message: `Lote ${b.code} listo para venta: ${b.currentQuantity} cabezas, ${b.avgCurrentWeightKg!.toFixed(1)} kg promedio`,
        });
      }
      // Superó el tiempo estándar en su sección.
      const limit = maxStayDays[b.environment.type];
      const days = Math.floor((now.getTime() - b.entryDate.getTime()) / DAY_MS);
      if (limit && days > limit) {
        wanted.push({
          type: AlertType.LOTE_ESTANCIA,
          severity: days > limit + 14 ? AlertSeverity.MEDIUM : AlertSeverity.LOW,
          penId: b.penId,
          match,
          message: `Lote ${b.code} lleva ${days} días en la sección (estándar ${limit}) — transferir o vender`,
        });
      }
    }
  }

  if (has("warehouse")) wanted.push(...(await lowStockAlerts(farmId)));

  if (state.lots) {
    const lots = await prisma.inventoryLot.findMany({
      where: { farmId, closedAt: null, expiresAt: { lte: new Date(now.getTime() + LOT_EXPIRY_LEAD_DAYS * DAY_MS) } },
      select: { lotNumber: true, expiresAt: true, item: { select: { name: true } } },
    });
    for (const l of lots) {
      const prefix = `${l.item.name} lote ${l.lotNumber}:`;
      const expired = l.expiresAt < now;
      wanted.push({
        type: AlertType.LOT_EXPIRING,
        severity: expired ? AlertSeverity.HIGH : AlertSeverity.MEDIUM,
        match: [prefix],
        message: `${prefix} ${expired ? "vencido el" : "vence el"} ${l.expiresAt.toISOString().slice(0, 10)}`,
      });
    }
  }

  return wanted;
}

/**
 * Pone al día los avisos de la granja y devuelve los que hay que notificar: los nuevos y los que subieron de gravedad.
 * Un aviso marcado como leído no vuelve a salir mientras siga la misma causa, salvo que se agrave.
 */
export async function generateAlerts(farmId: string): Promise<NewAlert[]> {
  const now = new Date();
  const [wanted, open] = await Promise.all([
    currentAlerts(farmId, now),
    prisma.alert.findMany({
      where: { farmId, type: { in: MANAGED_TYPES }, resolvedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, type: true, severity: true, message: true, isRead: true, animalId: true, penId: true },
    }),
  ]);
  const plan = planAlerts(open, wanted);

  for (const u of plan.update) await prisma.alert.update({ where: { id: u.id }, data: u.data });
  if (plan.resolve.length > 0) {
    await prisma.alert.updateMany({ where: { id: { in: plan.resolve } }, data: { isRead: true, resolvedAt: now } });
  }
  const notify: NewAlert[] = plan.update.flatMap((u) =>
    u.escalated ? [{ id: u.id, type: u.type, severity: u.data.severity, message: u.data.message }] : [],
  );
  for (const w of plan.create) {
    const a = await prisma.alert.create({
      data: { farmId, type: w.type, severity: w.severity, message: w.message, animalId: w.animalId ?? null, penId: w.penId ?? null },
    });
    notify.push({ id: a.id, type: a.type, severity: a.severity, message: a.message });
  }
  return notify;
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
  // Lo que el sistema controla se cierra cuando desaparece la causa; el resto termina al leerlo.
  return prisma.alert.update({
    where: { id },
    data: { isRead: true, ...(MANAGED_TYPES.includes(existing.type) ? {} : { resolvedAt: new Date() }) },
  });
}
