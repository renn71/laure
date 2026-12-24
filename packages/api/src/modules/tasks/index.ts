import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";
import {
  prisma,
  DevicePlatform,
  TaskPriority,
  TaskStatus,
  TaskType,
  Prisma,
  MovementType,
} from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant, assertAdmin } from "../../core/route-authz.js";
import { AppError } from "../../core/errors.js";
import { addMovement } from "../inventory/services/inventory.service.js";
import { notifyTaskAssigned } from "../../lib/notify.js";

const createTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  type: z.nativeEnum(TaskType).default(TaskType.OTHER),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.NORMAL),
  dueDate: z.string().datetime({ offset: true }).optional(),
  assignedToId: z.string().optional(),
  penId: z.string().optional(),
  batchId: z.string().optional(),
  animalId: z.string().optional(),
  recurrenceDays: z.number().int().min(1).max(365).optional(),
});

const updateTaskSchema = createTaskSchema.partial().extend({
  status: z.nativeEnum(TaskStatus).optional(),
  // `null` borra el dato al editar.
  description: z.string().max(2000).nullable().optional(),
  assignedToId: z.string().nullable().optional(),
  recurrenceDays: z.number().int().min(1).max(365).nullable().optional(),
});

const completeTaskSchema = z.object({
  completionNotes: z.string().max(1000).optional(),
  /** Vacunación/tratamiento aplicado al completar: descuenta stock y queda en el historial sanitario. */
  treatment: z
    .object({
      itemId: z.string().optional(), // por defecto, el producto del protocolo
      quantity: z.number().positive().max(100000),
      warehouseId: z.string().optional(),
      /** El producto no está cargado en el almacén: queda en el historial sin descontar. */
      withoutStock: z.boolean().optional(),
    })
    .optional(),
});

const listTasksQuerySchema = z.object({
  status: z.nativeEnum(TaskStatus).optional(),
  assignedToId: z.string().optional(),
  /** `me` filtra por el usuario autenticado; útil para la app móvil. */
  scope: z.enum(["all", "me"]).default("all"),
  from: z.string().optional(),
  to: z.string().optional(),
});

const registerDeviceSchema = z.object({
  token: z.string().min(10).max(500),
  platform: z.nativeEnum(DevicePlatform),
  deviceName: z.string().max(120).optional(),
});

const taskInclude = {
  assignedTo: { select: { id: true, firstName: true, lastName: true } },
  pen: { select: { id: true, code: true } },
  batch: { select: { id: true, code: true } },
  animal: { select: { id: true, earTag: true } },
  inventoryItem: { select: { id: true, name: true, unit: true } },
} as const;

type FarmParams = { farmId: string };
type IdParams = { farmId: string; id: string };

async function tenantFarm(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const { farmId } = req.params;
  if (!(await assertTenant(reply, req.claims!, farmId))) return null;
  return farmId;
}

async function listTasksHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await tenantFarm(req, reply);
  if (!farmId) return;
  const q = listTasksQuerySchema.parse(req.query ?? {});

  const where: Prisma.FarmTaskWhereInput = { farmId };
  if (q.status) where.status = q.status;
  if (q.scope === "me") where.assignedToId = req.claims!.sub;
  else if (q.assignedToId) where.assignedToId = q.assignedToId;
  if (q.from || q.to) {
    where.dueDate = {
      ...(q.from ? { gte: new Date(q.from) } : {}),
      ...(q.to ? { lte: new Date(q.to) } : {}),
    };
  }

  return reply.send(
    await prisma.farmTask.findMany({
      where,
      include: taskInclude,
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { priority: "desc" }],
      take: 300,
    }),
  );
}

/** Asignado, jaula, lote y animal deben ser de esta granja: si no, una tarea podría apuntar a datos de otra empresa. */
async function assertTaskRefs(
  farmId: string,
  refs: { assignedToId?: string | null; penId?: string | null; batchId?: string | null; animalId?: string | null },
) {
  const bad = (field: string) => new AppError(400, `${field} no pertenece a esta granja`, "INVALID_REFERENCE");
  if (refs.assignedToId) {
    const m = await prisma.farmMembership.findFirst({ where: { farmId, userId: refs.assignedToId, isActive: true }, select: { id: true } });
    if (!m) throw bad("El usuario asignado");
  }
  if (refs.penId && !(await prisma.pen.findFirst({ where: { id: refs.penId, farmId }, select: { id: true } }))) throw bad("La jaula");
  if (refs.batchId && !(await prisma.animalBatch.findFirst({ where: { id: refs.batchId, farmId }, select: { id: true } }))) throw bad("El lote");
  if (refs.animalId && !(await prisma.animal.findFirst({ where: { id: refs.animalId, farmId }, select: { id: true } }))) throw bad("El animal");
}

async function createTaskHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const { farmId } = req.params;
  if (!(await assertAdmin(reply, req.claims!, farmId))) return;
  const body = createTaskSchema.parse(req.body);
  await assertTaskRefs(farmId, body);
  const task = await prisma.farmTask.create({
    data: {
      farmId,
      ...body,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      createdById: req.claims!.sub,
    },
    include: taskInclude,
  });
  await notifyTaskAssigned(farmId, task, req.claims!.sub);
  return reply.code(201).send(task);
}

async function updateTaskHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await tenantFarm(req, reply);
  if (!farmId) return;
  const existing = await prisma.farmTask.findFirst({ where: { id: req.params.id, farmId } });
  if (!existing) throw new AppError(404, "Tarea no encontrada", "TASK_NOT_FOUND");
  const body = updateTaskSchema.parse(req.body);
  await assertTaskRefs(farmId, body);
  const task = await prisma.farmTask.update({
    where: { id: existing.id },
    data: { ...body, ...(body.dueDate ? { dueDate: new Date(body.dueDate) } : {}) },
    include: taskInclude,
  });
  if (task.assignedToId !== existing.assignedToId) await notifyTaskAssigned(farmId, task, req.claims!.sub);
  return reply.send(task);
}

/** Completa la tarea y, si es recurrente, deja la siguiente ocurrencia creada. */
async function completeTaskHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await tenantFarm(req, reply);
  if (!farmId) return;
  const task = await prisma.farmTask.findFirst({ where: { id: req.params.id, farmId } });
  if (!task) throw new AppError(404, "Tarea no encontrada", "TASK_NOT_FOUND");
  if (task.status === TaskStatus.DONE) throw new AppError(409, "La tarea ya está completada", "TASK_DONE");
  const body = completeTaskSchema.parse(req.body ?? {});
  const completedAt = new Date();

  if (body.treatment) {
    const itemId = body.treatment.itemId ?? task.inventoryItemId;
    if (!itemId) throw new AppError(400, "Elige el producto aplicado", "TREATMENT_ITEM_REQUIRED");
    if (!task.batchId && !task.animalId) {
      throw new AppError(400, "La tarea no tiene lote ni animal: registra el tratamiento desde el inventario", "TREATMENT_TARGET_REQUIRED");
    }
    // Primero el tratamiento (valida stock y permisos de almacén); si falla, la tarea queda pendiente.
    await addMovement(farmId, itemId, req.claims!.sub, {
      type: task.batchId ? MovementType.BATCH_TREATMENT : MovementType.ANIMAL_TREATMENT,
      quantity: body.treatment.quantity,
      ...(task.batchId ? { batchId: task.batchId } : { animalId: task.animalId! }),
      ...(body.treatment.warehouseId ? { warehouseId: body.treatment.warehouseId } : {}),
      notes: `Tarea: ${task.title}${body.treatment.withoutStock ? " (sin descontar del almacén)" : ""}`,
    }, { withoutStock: body.treatment.withoutStock });
  }

  return reply.send(
    await prisma.$transaction(async (tx) => {
      const done = await tx.farmTask.update({
        where: { id: task.id },
        data: { status: TaskStatus.DONE, completedAt, completionNotes: body.completionNotes },
        include: taskInclude,
      });
      if (task.recurrenceDays) {
        const base = task.dueDate ?? completedAt;
        const dueDate = new Date(base);
        dueDate.setDate(dueDate.getDate() + task.recurrenceDays);
        await tx.farmTask.create({
          data: {
            farmId,
            title: task.title,
            description: task.description,
            type: task.type,
            priority: task.priority,
            dueDate,
            assignedToId: task.assignedToId,
            createdById: task.createdById,
            penId: task.penId,
            batchId: task.batchId,
            animalId: task.animalId,
            inventoryItemId: task.inventoryItemId,
            recurrenceDays: task.recurrenceDays,
          },
        });
      }
      return done;
    }),
  );
}

async function deleteTaskHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const { farmId } = req.params;
  if (!(await assertAdmin(reply, req.claims!, farmId))) return;
  const existing = await prisma.farmTask.findFirst({ where: { id: req.params.id, farmId } });
  if (!existing) throw new AppError(404, "Tarea no encontrada", "TASK_NOT_FOUND");
  await prisma.farmTask.delete({ where: { id: existing.id } });
  return reply.send({ ok: true });
}

/** Resumen para el home de la app: pendientes, vencidas y de hoy. */
async function taskSummaryHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await tenantFarm(req, reply);
  if (!farmId) return;
  const userId = req.claims!.sub;
  const now = new Date();
  // Por día, igual que en la app: lo que vence hoy todavía no está vencido.
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const open = { in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] };

  const [pending, overdue, today, mine] = await Promise.all([
    prisma.farmTask.count({ where: { farmId, status: open } }),
    prisma.farmTask.count({ where: { farmId, status: open, dueDate: { lt: startOfDay } } }),
    prisma.farmTask.count({ where: { farmId, status: open, dueDate: { gte: startOfDay, lte: endOfDay } } }),
    prisma.farmTask.count({ where: { farmId, status: open, assignedToId: userId } }),
  ]);
  return reply.send({ pending, overdue, today, mine });
}

// ── Dispositivos para push ────────────────────────────────────────────────────

async function registerDeviceHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await tenantFarm(req, reply);
  if (!farmId) return;
  const body = registerDeviceSchema.parse(req.body);
  const device = await prisma.deviceToken.upsert({
    where: { token: body.token },
    create: { userId: req.claims!.sub, ...body },
    update: { userId: req.claims!.sub, isActive: true, lastSeenAt: new Date(), deviceName: body.deviceName },
  });
  return reply.code(201).send(device);
}

async function unregisterDeviceHandler(
  req: FastifyRequest<{ Params: { farmId: string; token: string } }>,
  reply: FastifyReply,
) {
  const farmId = await tenantFarm(req, reply);
  if (!farmId) return;
  await prisma.deviceToken.updateMany({
    where: { token: req.params.token, userId: req.claims!.sub },
    data: { isActive: false },
  });
  return reply.send({ ok: true });
}

async function notificationsHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await tenantFarm(req, reply);
  if (!farmId) return;
  return reply.send(
    await prisma.notificationLog.findMany({
      where: { farmId, OR: [{ userId: req.claims!.sub }, { userId: null }] },
      orderBy: { sentAt: "desc" },
      take: 50,
    }),
  );
}

export const tasksModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);

  fastify.get("/:farmId/tasks", listTasksHandler);
  fastify.post("/:farmId/tasks", createTaskHandler);
  fastify.get("/:farmId/tasks/summary", taskSummaryHandler);
  fastify.patch("/:farmId/tasks/:id", updateTaskHandler);
  fastify.post("/:farmId/tasks/:id/complete", completeTaskHandler);
  fastify.delete("/:farmId/tasks/:id", deleteTaskHandler);

  fastify.post("/:farmId/devices", registerDeviceHandler);
  fastify.delete("/:farmId/devices/:token", unregisterDeviceHandler);
  fastify.get("/:farmId/notifications", notificationsHandler);
};
