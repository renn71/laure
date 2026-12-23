import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma, AlertSeverity, AlertType, BiosecurityLogType } from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant } from "../../core/route-authz.js";
import { AppError } from "../../core/errors.js";
import { addToLot } from "../inventory/services/lots.service.js";
import { resolveWarehouse } from "../warehouses/services/stock.service.js";
import { assertNotFuture, assertRetroactiveAllowed } from "../../lib/data-quality.js";
import { notifyHealthEvent } from "../../lib/notify.js";

const when = z.string().datetime({ offset: true });
const opt = (max: number) => z.string().trim().max(max).optional().nullable();

const visitorSchema = z.object({
  visitorName: z.string().trim().min(2).max(120),
  documentId: opt(30),
  company: opt(120),
  vehiclePlate: opt(15),
  purpose: z.string().trim().min(2).max(200),
  lastPigContact: when.optional().nullable(),
  disinfected: z.boolean().default(false),
  enteredAt: when.optional(),
  notes: opt(500),
});

const logSchema = z.object({
  type: z.nativeEnum(BiosecurityLogType),
  occurredAt: when.optional(),
  area: opt(120),
  method: opt(120),
  quantity: opt(60),
  responsible: opt(120),
  description: opt(1000),
});

/** Días sin contacto con otros cerdos que se piden antes de entrar a la granja. */
const DOWNTIME_HOURS = 48;

export const biosecurityModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);

  fastify.get("/:farmId/biosecurity/visitors", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    return prisma.visitorLog.findMany({ where: { farmId }, orderBy: { enteredAt: "desc" }, take: 300 });
  });

  fastify.post("/:farmId/biosecurity/visitors", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const data = visitorSchema.parse(request.body);
    assertNotFuture("Fecha de ingreso", data.enteredAt);
    await assertRetroactiveAllowed(farmId, data.enteredAt, request.claims!.sub);
    const enteredAt = data.enteredAt ? new Date(data.enteredAt) : new Date();
    const lastPigContact = data.lastPigContact ? new Date(data.lastPigContact) : null;
    const visitor = await prisma.visitorLog.create({
      data: { ...data, farmId, enteredAt, lastPigContact, userId: request.claims!.sub },
    });
    const warning =
      lastPigContact && enteredAt.getTime() - lastPigContact.getTime() < DOWNTIME_HOURS * 3_600_000
        ? `Tuvo contacto con cerdos hace menos de ${DOWNTIME_HOURS} horas: no debería entrar al área limpia`
        : null;
    return reply.code(201).send({ ...visitor, warning });
  });

  fastify.post("/:farmId/biosecurity/visitors/:id/exit", async (request, reply) => {
    const { farmId, id } = request.params as { farmId: string; id: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const res = await prisma.visitorLog.updateMany({ where: { id, farmId, exitedAt: null }, data: { exitedAt: new Date() } });
    if (res.count === 0) throw new AppError(409, "La visita no existe o ya tiene salida", "VISIT_ALREADY_CLOSED");
    return { ok: true };
  });

  fastify.get("/:farmId/biosecurity/logs", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const q = z.object({ type: z.nativeEnum(BiosecurityLogType).optional() }).parse(request.query ?? {});
    return prisma.biosecurityLog.findMany({ where: { farmId, type: q.type }, orderBy: { occurredAt: "desc" }, take: 300 });
  });

  fastify.post("/:farmId/biosecurity/logs", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const data = logSchema.parse(request.body);
    assertNotFuture("Fecha", data.occurredAt);
    await assertRetroactiveAllowed(farmId, data.occurredAt, request.claims!.sub);
    const occurredAt = data.occurredAt ? new Date(data.occurredAt) : new Date();
    const log = await prisma.biosecurityLog.create({ data: { ...data, farmId, occurredAt, userId: request.claims!.sub } });
    if (log.type === BiosecurityLogType.DISEASE_SUSPICION) {
      await prisma.alert.create({
        data: {
          farmId,
          type: AlertType.DISEASE,
          severity: AlertSeverity.HIGH,
          message: `Sospecha de enfermedad${log.area ? ` en ${log.area}` : ""}: avisa a SENASAG si es de notificación obligatoria`,
        },
      });
      await notifyHealthEvent(
        farmId,
        { title: "Sospecha de enfermedad", body: [log.area, log.description].filter(Boolean).join(": ") || "Se registró una sospecha de enfermedad.", data: { type: "alert" } },
        { exceptUserId: request.claims!.sub },
      );
    }
    return reply.code(201).send(log);
  });

  fastify.post("/:farmId/biosecurity/logs/:id/notified", async (request, reply) => {
    const { farmId, id } = request.params as { farmId: string; id: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const res = await prisma.biosecurityLog.updateMany({
      where: { id, farmId, type: BiosecurityLogType.DISEASE_SUSPICION, notifiedAt: null },
      data: { notifiedAt: new Date() },
    });
    if (res.count === 0) throw new AppError(409, "No es una sospecha pendiente de aviso", "NOT_PENDING");
    return { ok: true };
  });

  fastify.delete("/:farmId/biosecurity/logs/:id", async (request, reply) => {
    const { farmId, id } = request.params as { farmId: string; id: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const res = await prisma.biosecurityLog.deleteMany({ where: { id, farmId } });
    if (res.count === 0) return reply.code(404).send({ error: "No se encontró el registro", code: "NOT_FOUND" });
    return reply.code(204).send();
  });

  // ── Vencimiento de insumos ──
  fastify.get("/:farmId/inventory-lots", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    return prisma.inventoryLot.findMany({
      where: { farmId, closedAt: null },
      include: { item: { select: { name: true, unit: true } }, warehouse: { select: { id: true, name: true } } },
      orderBy: { expiresAt: "asc" },
    });
  });

  fastify.post("/:farmId/inventory-lots", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const data = z
      .object({ itemId: z.string(), lotNumber: z.string().trim().min(1).max(60), expiresAt: when, quantity: z.number().positive(), warehouseId: z.string().optional() })
      .parse(request.body);
    // Asigna lote a existencias que ya estaban: no suma stock.
    const lot = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findFirst({ where: { id: data.itemId, farmId }, select: { unit: true } });
      if (!item) throw new AppError(400, "Insumo no encontrado", "ITEM_NOT_FOUND");
      const warehouse = await resolveWarehouse(tx, farmId, data.warehouseId);
      const stock = await tx.warehouseStock.findUnique({ where: { warehouseId_itemId: { warehouseId: warehouse.id, itemId: data.itemId } } });
      const sum = await tx.inventoryLot.aggregate({ where: { itemId: data.itemId, warehouseId: warehouse.id, closedAt: null }, _sum: { quantity: true } });
      const free = Math.round(((stock?.quantity ?? 0) - (sum._sum.quantity ?? 0)) * 1000) / 1000;
      if (data.quantity > free) {
        throw new AppError(409, `Solo hay ${Math.max(free, 0)} ${item.unit} sin lote. Si es mercadería nueva, regístrala como entrada.`, "LOT_EXCEEDS_STOCK");
      }
      return addToLot(tx, { ...data, farmId, warehouseId: warehouse.id, expiresAt: new Date(data.expiresAt) });
    });
    return reply.code(201).send(lot);
  });

  fastify.post("/:farmId/inventory-lots/:id/close", async (request, reply) => {
    const { farmId, id } = request.params as { farmId: string; id: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const closed = await prisma.inventoryLot.updateMany({ where: { id, farmId, closedAt: null }, data: { closedAt: new Date() } });
    if (closed.count === 0) throw new AppError(404, "El lote no existe o ya está cerrado", "LOT_NOT_FOUND");
    return { ok: true };
  });
};
