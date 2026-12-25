import { getReorderList } from "../services/reorder.service.js";
import type { FastifyRequest, FastifyReply } from "fastify";
import { MovementType } from "@greeet/database";
import { assertTenant, assertAdmin, assertCan } from "../../../core/route-authz.js";
import { createItemSchema, updateItemSchema, createMovementSchema } from "../schemas/inventory.schema.js";
import * as inventoryService from "../services/inventory.service.js";

export async function listItemsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const { category, warehouseId, archived } = request.query as { category?: string; warehouseId?: string; archived?: string };
  return inventoryService.listItems(farmId, category, warehouseId, archived === "true");
}

export async function createItemHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = createItemSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const item = await inventoryService.createItem(farmId, parsed.data, request.claims!.sub);
  return reply.code(201).send(item);
}

export async function updateItemHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = updateItemSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const result = await inventoryService.updateItem(farmId, id, parsed.data);
  if (!result) return reply.code(404).send({ error: "Not found" });
  return result;
}

export async function deleteItemHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const deleted = await inventoryService.deleteItem(farmId, id);
  if (!deleted) return reply.code(404).send({ error: "Not found" });
  return reply.code(204).send();
}

export async function listMovementsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const result = await inventoryService.listMovements(farmId, id);
  if (!result) return reply.code(404).send({ error: "Not found" });
  return result;
}

export async function listFarmTreatmentsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const q = request.query as { dateFrom?: string; dateTo?: string; animalId?: string; limit?: string };
  return inventoryService.listFarmTreatments(farmId, {
    dateFrom: q.dateFrom,
    dateTo: q.dateTo,
    animalId: q.animalId,
    limit: q.limit ? parseInt(q.limit, 10) : undefined,
  });
}

export async function addMovementHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;

  const parsed = createMovementSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });

  // Altas y ajustes de inventario exigen gestionar el almacén; las salidas las pueden hacer quienes tratan o dan de comer.
  if (parsed.data.type === MovementType.ENTRY || parsed.data.type === MovementType.ADJUSTMENT) {
    if (!(await assertCan(reply, request.claims!, farmId, ["warehouse.movements.create"]))) return;
  }

  const movement = await inventoryService.addMovement(farmId, id, request.claims!.sub, parsed.data);
  return reply.code(201).send(movement);
}

export async function reorderHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return getReorderList(farmId);
}
