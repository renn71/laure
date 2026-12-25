import type { FastifyRequest, FastifyReply } from "fastify";
import type { ZodTypeAny, z } from "zod";
import { assertTenant, assertCan } from "../../../core/route-authz.js";
import {
  createWarehouseSchema,
  updateWarehouseSchema,
  updateWarehouseStockSchema,
  createTransferSchema,
  listTransfersQuerySchema,
  listMovementsQuerySchema,
  receiveTransferSchema,
  voidMovementSchema,
  receiveOrderSchema,
  createCountSchema,
  updateCountLinesSchema,
  tenantSettingsSchema,
} from "../schemas/warehouses.schema.js";
import * as warehouses from "../services/warehouses.service.js";
import * as movements from "../services/movements.service.js";
import * as transfers from "../services/transfers.service.js";
import * as counts from "../services/counts.service.js";
import { listPendingOrders, receiveOrder } from "../services/orders.service.js";
import { voidMovement } from "../../inventory/services/void.service.js";
import { getValuation } from "../services/valuation.service.js";
import { inventoryContext } from "../services/access.service.js";
import { getInventorySettingsWithLocks, updateInventorySettingsAsTenant } from "../services/settings.service.js";

type Params = { farmId: string; id: string; itemId: string };

function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const parsed = schema.safeParse(data);
  if (parsed.success) return parsed.data;
  // Lanzar (y no responder aquí) evita que Fastify intente enviar una segunda respuesta al volver del handler.
  throw parsed.error;
}

async function tenant(request: FastifyRequest, reply: FastifyReply) {
  const p = request.params as Params;
  return (await assertTenant(reply, request.claims!, p.farmId)) ? p : null;
}
/** Escrituras: el permiso de cada vista (transferencias, conteos, almacenes) lo exige el hook global. */
const manager = tenant;

// ── Almacenes ─────────────────────────────────────────────────────────────────

export async function listWarehousesHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  const { active } = request.query as { active?: string };
  return warehouses.listWarehouses(p.farmId, active !== "true");
}

export async function getWarehouseHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  return warehouses.getWarehouse(p.farmId, p.id);
}

export async function createWarehouseHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const body = parse(createWarehouseSchema, request.body);
  return reply.code(201).send(await warehouses.createWarehouse(p.farmId, body));
}

export async function updateWarehouseHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const body = parse(updateWarehouseSchema, request.body);
  return warehouses.updateWarehouse(p.farmId, p.id, body);
}

export async function deleteWarehouseHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  return warehouses.deleteWarehouse(p.farmId, p.id);
}

export async function setDefaultWarehouseHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  return warehouses.updateWarehouse(p.farmId, p.id, { isDefault: true });
}

export async function updateWarehouseStockHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const body = parse(updateWarehouseStockSchema, request.body);
  return warehouses.updateWarehouseStock(p.farmId, p.id, p.itemId, body);
}

// ── Contexto y configuración ──────────────────────────────────────────────────

export async function contextHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  return inventoryContext(p.farmId, request.claims!.sub);
}

export async function getSettingsHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  return getInventorySettingsWithLocks(p.farmId);
}

export async function updateSettingsHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = request.params as Params;
  if (!(await assertCan(reply, request.claims!, p.farmId, ["settings.farm.edit"]))) return;
  const body = parse(tenantSettingsSchema, request.body);
  return updateInventorySettingsAsTenant(p.farmId, body);
}

// ── Kardex y valorización ─────────────────────────────────────────────────────

export async function listMovementsHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  const q = parse(listMovementsQuerySchema, request.query);
  return movements.listMovements(p.farmId, q);
}

export async function exportMovementsHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  const q = parse(listMovementsQuerySchema, request.query);
  const csv = await movements.exportMovementsCsv(p.farmId, q);
  const stamp = new Date().toISOString().slice(0, 10);
  return reply
    .header("Content-Type", "text/csv; charset=utf-8")
    .header("Content-Disposition", `attachment; filename="kardex-${stamp}.csv"`)
    .send(csv);
}

export async function voidMovementHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const { reason } = parse(voidMovementSchema, request.body ?? {});
  return voidMovement(p.farmId, p.id, request.claims!.sub, reason);
}

export async function valuationHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = request.params as Params;
  if (!(await assertCan(reply, request.claims!, p.farmId, ["warehouse.stock.costs"]))) return;
  const { warehouseId } = request.query as { warehouseId?: string };
  return getValuation(p.farmId, warehouseId || undefined);
}

// ── Transferencias ────────────────────────────────────────────────────────────

export async function listTransfersHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  const q = parse(listTransfersQuerySchema, request.query);
  return transfers.listTransfers(p.farmId, q);
}

export async function createTransferHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const body = parse(createTransferSchema, request.body);
  return reply.code(201).send(await transfers.createTransfer(p.farmId, request.claims!.sub, body));
}

export async function receiveTransferHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const body = parse(receiveTransferSchema, request.body ?? {});
  return transfers.receiveTransfer(p.farmId, p.id, request.claims!.sub, body);
}

export async function cancelTransferHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  return transfers.cancelTransfer(p.farmId, p.id, request.claims!.sub);
}

// ── Compras por recibir ───────────────────────────────────────────────────────

export async function listOrdersHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  return listPendingOrders(p.farmId);
}

export async function receiveOrderHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const body = parse(receiveOrderSchema, request.body ?? {});
  return receiveOrder(p.farmId, p.id, body, request.claims!.sub);
}

// ── Conteos físicos ───────────────────────────────────────────────────────────

export async function listCountsHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  const { warehouseId } = request.query as { warehouseId?: string };
  return counts.listCounts(p.farmId, warehouseId || undefined);
}

export async function getCountHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await tenant(request, reply); if (!p) return;
  return counts.getCount(p.farmId, p.id);
}

export async function createCountHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const body = parse(createCountSchema, request.body);
  return reply.code(201).send(await counts.createCount(p.farmId, request.claims!.sub, body));
}

export async function updateCountHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  const body = parse(updateCountLinesSchema, request.body);
  return counts.updateCountLines(p.farmId, p.id, body);
}

export async function applyCountHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  return counts.applyCount(p.farmId, p.id, request.claims!.sub);
}

export async function cancelCountHandler(request: FastifyRequest, reply: FastifyReply) {
  const p = await manager(request, reply); if (!p) return;
  return counts.cancelCount(p.farmId, p.id);
}
