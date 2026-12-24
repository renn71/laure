import { prisma, AlertSeverity, AlertType, BatchStatus, CycleStatus, FarmRole, TaskPriority, TaskStatus, TaskType } from "@greeet/database";
import { sendPushToUsers } from "../../../lib/push.js";
import { generateAlerts, type NewAlert } from "./alerts.service.js";
import { getProductionSettings } from "../../../lib/production-settings.js";
import { generateHealthTasks } from "../../health-protocols/index.js";
import { reportError } from "../../../lib/report-error.js";
import { featureOn, getFarmFeatures } from "../../../core/farm-features.js";
import { closeForgottenVisits, sendDailyTaskSummaries, sendOpenVisitsReminder } from "../../../lib/notify.js";
import { runBillingCycle } from "../../billing/services/billing-cycle.service.js";

const DAY_MS = 86400000;
const OPEN_TASK_STATUSES = [TaskStatus.PENDING, TaskStatus.IN_PROGRESS];

/** Días antes del parto esperado para crear la tarea de preparación. */
const FARROW_TASK_LEAD_DAYS = 3;

async function ensureTask(
  farmId: string,
  task: {
    title: string;
    description: string;
    type: TaskType;
    priority: TaskPriority;
    dueDate: Date;
    animalId?: string;
    batchId?: string;
  },
) {
  const existing = await prisma.farmTask.findFirst({
    // Abierta, o creada hace poco aunque ya se haya completado (evita recrearla cada 30 min).
    where: {
      farmId,
      title: task.title,
      OR: [{ status: { in: OPEN_TASK_STATUSES } }, { createdAt: { gte: new Date(Date.now() - 30 * DAY_MS) } }],
    },
    select: { id: true },
  });
  if (existing) return;
  await prisma.farmTask.create({ data: { farmId, ...task } });
}

/** Tareas que el sistema crea solo a partir del ciclo reproductivo y de los lotes. */
export async function generateFlowTasks(farmId: string): Promise<void> {
  const now = new Date();
  const settings = await getProductionSettings(farmId);
  const { modules, state } = await getFarmFeatures(farmId);
  if (!modules.includes("tasks")) return;
  const hasAnimals = modules.includes("animals");

  const farrowSoon = new Date(now.getTime() + FARROW_TASK_LEAD_DAYS * DAY_MS);
  const gestating = !hasAnimals ? [] : await prisma.reproductiveCycle.findMany({
    where: { farmId, status: CycleStatus.GESTATING, expectedFarrowDate: { lte: farrowSoon } },
    select: { motherAnimalId: true, expectedFarrowDate: true, mother: { select: { earTag: true } } },
  });
  for (const c of gestating) {
    await ensureTask(farmId, {
      title: `Preparar parto de madre ${c.mother.earTag}`,
      description: "Limpiar y desinfectar la maternidad, trasladar a la madre y tener listo el material de parto.",
      type: TaskType.OTHER,
      priority: TaskPriority.HIGH,
      dueDate: c.expectedFarrowDate ?? now,
      animalId: c.motherAnimalId,
    });
  }

  const lactating = !hasAnimals ? [] : await prisma.reproductiveCycle.findMany({
    where: {
      farmId,
      status: CycleStatus.LACTATING,
      actualFarrowDate: { lte: new Date(now.getTime() - settings.weaningTaskDays * DAY_MS) },
    },
    select: { motherAnimalId: true, mother: { select: { earTag: true } } },
  });
  for (const c of lactating) {
    await ensureTask(farmId, {
      title: `Destetar camada de madre ${c.mother.earTag}`,
      description: "Registrar el destete, pesar la camada y crear los lotes en la sala de destete.",
      type: TaskType.WEANING,
      priority: TaskPriority.HIGH,
      dueDate: now,
      animalId: c.motherAnimalId,
    });
  }

  // Manejos de la camada por día de vida. La ventana evita crear tareas ya pasadas de camadas antiguas.
  const litterCare = [
    { day: settings.ironDay, label: "Aplicar hierro", detail: "Hierro dextrano a toda la camada. Anota si algún lechón queda sin aplicar." },
    { day: settings.castrationDay, label: "Castrar", detail: "Castración de los machos y revisión de heridas en los días siguientes." },
  ].filter((c) => c.day > 0 && state.litterTasks);
  const litters = await prisma.reproductiveCycle.findMany({
    where: { farmId, status: CycleStatus.LACTATING, actualFarrowDate: { not: null } },
    select: { motherAnimalId: true, actualFarrowDate: true, mother: { select: { earTag: true } } },
  });
  for (const c of litters) {
    const age = Math.floor((now.getTime() - c.actualFarrowDate!.getTime()) / DAY_MS);
    for (const care of litterCare) {
      if (age < care.day - 1 || age > care.day + 7) continue;
      await ensureTask(farmId, {
        title: `${care.label}: camada de madre ${c.mother.earTag}`,
        description: care.detail,
        type: TaskType.OTHER,
        priority: TaskPriority.NORMAL,
        dueDate: new Date(c.actualFarrowDate!.getTime() + care.day * DAY_MS),
        animalId: c.motherAnimalId,
      });
    }
  }

  const weighCutoff = new Date(now.getTime() - settings.weighEveryDays * DAY_MS);
  const batches = !state.weighing ? [] : await prisma.animalBatch.findMany({
    where: { farmId, status: BatchStatus.ACTIVE, currentQuantity: { gt: 0 }, entryDate: { lte: weighCutoff } },
    select: {
      id: true,
      code: true,
      penId: true,
      weightRecords: { orderBy: { recordedAt: "desc" }, take: 1, select: { recordedAt: true } },
    },
  });
  for (const b of batches) {
    const last = b.weightRecords[0]?.recordedAt;
    if (last && last > weighCutoff) continue;
    await ensureTask(farmId, {
      title: `Pesar lote ${b.code}`,
      description: `Sin pesaje en los últimos ${settings.weighEveryDays} días. Registrar el peso promedio de una muestra.`,
      type: TaskType.WEIGHING,
      priority: TaskPriority.NORMAL,
      dueDate: now,
      batchId: b.id,
    });
  }
}

async function notifyNewAlerts(farmId: string, created: NewAlert[]): Promise<void> {
  const urgent = created.filter((a) => a.severity === AlertSeverity.HIGH || a.type === AlertType.LOTE_LISTO);
  if (urgent.length === 0) return;
  if (!(await featureOn(farmId, "pushAlerts"))) return;
  const admins = await prisma.farmMembership.findMany({
    where: { farmId, isActive: true, role: FarmRole.FARM_ADMIN },
    select: { userId: true },
  });
  const userIds = admins.map((a) => a.userId);
  for (const a of urgent) {
    await sendPushToUsers(farmId, userIds, {
      title: "Desa — alerta de granja",
      body: a.message,
      data: { alertId: a.id, type: a.type },
      alertId: a.id,
    });
  }
}

/** Alertas + tareas automáticas + push para una granja. */
export async function runFarmAutomation(farmId: string): Promise<void> {
  const created = await generateAlerts(farmId);
  await generateFlowTasks(farmId);
  const { modules, state } = await getFarmFeatures(farmId);
  if (modules.includes("tasks") && state.healthCalendar) await generateHealthTasks(farmId);
  await notifyNewAlerts(farmId, created);
  if (modules.includes("tasks")) await sendDailyTaskSummaries(farmId);
  if (state.visitAutoExit) {
    await closeForgottenVisits(farmId);
    await sendOpenVisitsReminder(farmId);
  }
}

const INTERVAL_MS = 30 * 60 * 1000;

/** Ejecuta la automatización de todas las granjas cada 30 min, sin depender de que alguien abra la app. */
export function startAutomationScheduler(): () => void {
  if (process.env.AUTOMATION_DISABLED === "1") return () => undefined;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runBillingCycle().catch((e) => reportError(e, "cobro de suscripciones"));
      const farms = await prisma.farm.findMany({ select: { id: true } });
      for (const f of farms) {
        await runFarmAutomation(f.id).catch((e) => reportError(e, "automatización"));
      }
    } finally {
      running = false;
    }
  };
  const first = setTimeout(() => void tick(), 15_000);
  const timer = setInterval(() => void tick(), INTERVAL_MS);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
