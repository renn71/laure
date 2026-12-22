import { fmtQty } from "../../lib/format.js";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma, TaskStatus, TaskType } from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant } from "../../core/route-authz.js";
import { AppError } from "../../core/errors.js";
import { csfVaccineWarning } from "../../lib/senasag.js";

const createSchema = z
  .object({
    itemId: z.string().min(1),
    animalId: z.string().optional(),
    batchId: z.string().optional(),
    diagnosis: z.string().trim().max(300).optional(),
    dose: z.number().positive(),
    applications: z.number().int().min(1).max(30),
    intervalDays: z.number().int().min(1).max(365),
    startDate: z.string().datetime({ offset: true }),
    prescribedBy: z.string().trim().max(150).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((v) => !v.animalId !== !v.batchId, { message: "Elige un animal o un lote", path: ["animalId"] });

const include = {
  item: { select: { name: true, unit: true, withdrawalDays: true, specs: true } },
  animal: { select: { earTag: true } },
  batch: { select: { code: true, currentQuantity: true } },
  tasks: { select: { id: true, status: true, dueDate: true, completedAt: true }, orderBy: { dueDate: "asc" as const } },
};

/** Tratamientos indicados en varias dosis: cada aplicación queda como tarea y al completarla descuenta del almacén. */
export const treatmentPlansModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);

  fastify.get("/:farmId/treatment-plans", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    return prisma.treatmentPlan.findMany({ where: { farmId }, include, orderBy: { createdAt: "desc" }, take: 200 });
  });

  fastify.post("/:farmId/treatment-plans", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const data = createSchema.parse(request.body);

    const [item, animal, batch, farm] = await Promise.all([
      prisma.inventoryItem.findFirst({ where: { id: data.itemId, farmId } }),
      data.animalId ? prisma.animal.findFirst({ where: { id: data.animalId, farmId, status: "ALIVE" } }) : null,
      data.batchId ? prisma.animalBatch.findFirst({ where: { id: data.batchId, farmId, status: "ACTIVE" } }) : null,
      prisma.farm.findUniqueOrThrow({ where: { id: farmId }, select: { department: true } }),
    ]);
    if (!item) throw new AppError(400, "Producto no encontrado", "ITEM_NOT_FOUND");
    if (data.animalId && !animal) throw new AppError(400, "Animal no encontrado o dado de baja", "ANIMAL_NOT_FOUND");
    if (data.batchId && !batch) throw new AppError(400, "Lote no encontrado o cerrado", "BATCH_NOT_FOUND");

    const target = animal ? `arete ${animal.earTag}` : `lote ${batch!.code}`;
    const start = new Date(data.startDate);
    const plan = await prisma.treatmentPlan.create({
      data: {
        ...data,
        farmId,
        startDate: start,
        createdById: request.claims!.sub,
        tasks: {
          create: Array.from({ length: data.applications }, (_, i) => ({
            farmId,
            type: TaskType.VACCINATION,
            title: `${item.name}: ${data.dose} ${item.unit} a ${target} (${i + 1}/${data.applications})`,
            description: [data.diagnosis, data.notes].filter(Boolean).join(" · ") || null,
            dueDate: new Date(start.getTime() + i * data.intervalDays * 86_400_000),
            createdById: request.claims!.sub,
            animalId: data.animalId,
            batchId: data.batchId,
            inventoryItemId: item.id,
            dose: data.dose,
          })),
        },
      },
      include,
    });

    const needed = data.dose * data.applications;
    const warnings = [
      csfVaccineWarning(farm.department, item.name),
      item.stock < needed ? `Para todo el tratamiento se necesitan ${fmtQty(needed)} ${item.unit} y hay ${fmtQty(item.stock)}` : null,
    ].filter(Boolean);
    return reply.code(201).send({ ...plan, warning: warnings.join(". ") || null });
  });

  fastify.post("/:farmId/treatment-plans/:id/cancel", async (request, reply) => {
    const { farmId, id } = request.params as { farmId: string; id: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const plan = await prisma.treatmentPlan.findFirst({ where: { id, farmId, cancelledAt: null } });
    if (!plan) throw new AppError(404, "El tratamiento no existe o ya está suspendido", "PLAN_NOT_FOUND");
    await prisma.$transaction([
      prisma.farmTask.updateMany({
        where: { treatmentPlanId: id, status: { in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] } },
        data: { status: TaskStatus.CANCELLED },
      }),
      prisma.treatmentPlan.update({ where: { id }, data: { cancelledAt: new Date() } }),
    ]);
    return { ok: true };
  });
};
