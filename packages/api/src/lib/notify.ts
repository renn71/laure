import { prisma, FarmRole, TaskStatus } from "@greeet/database";
import { featureOn } from "../core/farm-features.js";
import { sendPushToUsers, type PushPayload } from "./push.js";

/**
 * Avisos al celular según lo que pasa en la granja. Cada tipo respeta su interruptor
 * (`pushTasks`, `pushAlerts`) y nunca rompe la operación que lo originó.
 */

/** Bolivia no cambia de hora: UTC−4 todo el año. */
const LOCAL_OFFSET_MS = -4 * 3_600_000;
/** Desde qué hora local sale el resumen de la mañana. */
const SUMMARY_HOUR = 6;

async function usersWithRoles(farmId: string, roles: FarmRole[]): Promise<string[]> {
  const rows = await prisma.farmMembership.findMany({ where: { farmId, isActive: true, role: { in: roles } }, select: { userId: true } });
  return [...new Set(rows.map((r) => r.userId))];
}

/** Aviso a los administradores y, si es sanitario, también a los veterinarios. */
export async function notifyHealthEvent(farmId: string, payload: PushPayload, opts: { exceptUserId?: string } = {}): Promise<void> {
  try {
    if (!(await featureOn(farmId, "pushAlerts"))) return;
    const users = (await usersWithRoles(farmId, [FarmRole.FARM_ADMIN, FarmRole.VETERINARIAN])).filter((u) => u !== opts.exceptUserId);
    await sendPushToUsers(farmId, users, payload);
  } catch (e) {
    console.error("[notify] health", e);
  }
}

/** Aviso a quien le asignan una tarea (si no se la asignó a sí mismo). */
export async function notifyTaskAssigned(
  farmId: string,
  task: { id: string; title: string; dueDate: Date | null; assignedToId: string | null },
  byUserId: string,
): Promise<void> {
  try {
    if (!task.assignedToId || task.assignedToId === byUserId) return;
    if (!(await featureOn(farmId, "pushTasks"))) return;
    const when = task.dueDate ? ` · para el ${task.dueDate.toLocaleDateString("es-BO", { timeZone: "America/La_Paz" })}` : "";
    await sendPushToUsers(farmId, [task.assignedToId], {
      title: "Te asignaron una tarea",
      body: `${task.title}${when}`,
      data: { type: "task", taskId: task.id },
    });
  } catch (e) {
    console.error("[notify] task", e);
  }
}

/** Inicio del día local (Bolivia) de `now`, en UTC. */
export function localDayStart(now: Date): Date {
  const local = new Date(now.getTime() + LOCAL_OFFSET_MS);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - LOCAL_OFFSET_MS);
}

/** Hora local (0–23) de `now` en Bolivia. */
export function localHour(now: Date): number {
  return new Date(now.getTime() + LOCAL_OFFSET_MS).getUTCHours();
}

/** Texto del resumen: "3 tareas para hoy (1 atrasada)". */
export function summaryText(today: number, overdue: number): string {
  const total = today + overdue;
  const head = `${total} ${total === 1 ? "tarea" : "tareas"} para hoy`;
  return overdue > 0 ? `${head} (${overdue} ${overdue === 1 ? "atrasada" : "atrasadas"})` : head;
}

/**
 * Resumen de la mañana: a cada persona con tareas pendientes para hoy (o atrasadas), una vez por día.
 * Lo llama el programador cada 30 minutos; antes de las 6:00 no hace nada y lo ya enviado hoy no se repite.
 */
export async function sendDailyTaskSummaries(farmId: string, now = new Date()): Promise<number> {
  if (localHour(now) < SUMMARY_HOUR) return 0;
  if (!(await featureOn(farmId, "pushTasks"))) return 0;
  const dayStart = localDayStart(now);
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);

  const pending = await prisma.farmTask.findMany({
    where: {
      farmId,
      assignedToId: { not: null },
      status: { in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] },
      dueDate: { lt: dayEnd },
    },
    select: { assignedToId: true, dueDate: true },
  });
  const perUser = new Map<string, { today: number; overdue: number }>();
  for (const t of pending) {
    const c = perUser.get(t.assignedToId!) ?? { today: 0, overdue: 0 };
    if (t.dueDate! < dayStart) c.overdue++;
    else c.today++;
    perUser.set(t.assignedToId!, c);
  }
  if (perUser.size === 0) return 0;

  const already = await prisma.notificationLog.findMany({
    where: { farmId, userId: { in: [...perUser.keys()] }, sentAt: { gte: dayStart }, data: { path: ["type"], equals: "daily" } },
    select: { userId: true },
  });
  const done = new Set(already.map((a) => a.userId));
  let sent = 0;
  for (const [userId, c] of perUser) {
    if (done.has(userId)) continue;
    await sendPushToUsers(farmId, [userId], { title: "Buenos días", body: summaryText(c.today, c.overdue), data: { type: "daily" } });
    sent++;
  }
  return sent;
}

/** Desde qué hora local se avisa que alguien sigue dentro. */
const VISITS_HOUR = 18;

/** Fin del día local en que entró la visita (23:59 en Bolivia). */
export function visitDayEnd(enteredAt: Date): Date {
  return new Date(localDayStart(enteredAt).getTime() + 86_400_000 - 60_000);
}

/** Cierra las visitas de días anteriores a las que nadie les marcó la salida. */
export async function closeForgottenVisits(farmId: string, now = new Date()): Promise<number> {
  const rows = await prisma.visitorLog.findMany({
    where: { farmId, exitedAt: null, enteredAt: { lt: localDayStart(now) } },
    select: { id: true, enteredAt: true },
  });
  for (const v of rows) {
    await prisma.visitorLog.updateMany({ where: { id: v.id, exitedAt: null }, data: { exitedAt: visitDayEnd(v.enteredAt), autoExit: true } });
  }
  return rows.length;
}

/** Al final de la tarde, una vez por día: recuerda a los administradores quién sigue dentro de la granja. */
export async function sendOpenVisitsReminder(farmId: string, now = new Date()): Promise<void> {
  if (localHour(now) < VISITS_HOUR || !(await featureOn(farmId, "pushAlerts"))) return;
  const dayStart = localDayStart(now);
  const inside = await prisma.visitorLog.findMany({ where: { farmId, exitedAt: null }, orderBy: { enteredAt: "asc" }, select: { visitorName: true } });
  if (inside.length === 0) return;
  const sent = await prisma.notificationLog.findFirst({
    where: { farmId, sentAt: { gte: dayStart }, data: { path: ["type"], equals: "visits" } },
    select: { id: true },
  });
  if (sent) return;
  const names = inside.slice(0, 3).map((v) => v.visitorName).join(", ");
  await sendPushToUsers(farmId, await usersWithRoles(farmId, [FarmRole.FARM_ADMIN]), {
    title: inside.length === 1 ? "Una visita sigue dentro" : `${inside.length} visitas siguen dentro`,
    body: `${names}${inside.length > 3 ? ` y ${inside.length - 3} más` : ""}. Marca la salida si ya se fueron.`,
    data: { type: "visits" },
  });
}
