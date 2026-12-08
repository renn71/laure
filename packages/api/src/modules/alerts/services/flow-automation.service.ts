import { prisma, AlertSeverity, AlertType, BatchStatus, CycleStatus, FarmRole, TaskPriority, TaskStatus, TaskType } from "@greeet/database";
import { sendPushToUsers } from "../../../lib/push.js";
import { generateAlerts, type NewAlert } from "./alerts.service.js";
import { generateHealthTasks } from "../../health-protocols/index.js";

const DAY_MS = 86400000;
const OPEN_TASK_STATUSES = [TaskStatus.PENDING, TaskStatus.IN_PROGRESS];

/** Días sin pesar un lote activo antes de generar la tarea "Pesar lote". */
const WEIGH_EVERY_DAYS = 14;
/** Edad de lactancia (días) desde la cual se pide programar el destete. */
const WEANING_TASK_FROM_DAYS = 21;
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

  const farrowSoon = new Date(now.getTime() + FARROW_TASK_LEAD_DAYS * DAY_MS);
  const gestating = await prisma.reproductiveCycle.findMany({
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

  const lactating = await prisma.reproductiveCycle.findMany({
    where: {
      farmId,
      status: CycleStatus.LACTATING,
      actualFarrowDate: { lte: new Date(now.getTime() - WEANING_TASK_FROM_DAYS * DAY_MS) },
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

  const weighCutoff = new Date(now.getTime() - WEIGH_EVERY_DAYS * DAY_MS);
  const batches = await prisma.animalBatch.findMany({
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
      description: `Sin pesaje en los últimos ${WEIGH_EVERY_DAYS} días. Registrar el peso promedio de una muestra.`,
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
  const admins = await prisma.farmMembership.findMany({
    where: { farmId, isActive: true, role: FarmRole.FARM_ADMIN },
    select: { userId: true },
  });
  const userIds = admins.map((a) => a.userId);
  for (const a of urgent) {
    await sendPushToUsers(farmId, userIds, {
      title: "Laurë — alerta de granja",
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
  await generateHealthTasks(farmId);
  await notifyNewAlerts(farmId, created);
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
      const farms = await prisma.farm.findMany({ select: { id: true } });
      for (const f of farms) {
        await runFarmAutomation(f.id).catch((e) => console.error(`[automation] farm ${f.id}`, e));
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
