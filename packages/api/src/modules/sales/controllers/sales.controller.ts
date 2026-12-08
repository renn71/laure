import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant, assertAdmin } from "../../../core/route-authz.js";
import {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  listSalesOrders,
  getSalesOrder,
  createSalesOrder,
  updateSalesOrder,
  getCostReference,
  confirmSalesOrder,
  cancelSalesOrder,
  dispatchSalesOrder,
  createSettlement,
  confirmSettlement,
  recordPayment,
  voidExecution,
  listReceivables,
  listExecutions,
  getExecution,
  getBatchEconomics,
  getBatchMarginReport,
  getGmaPrefill,
} from "../services/sales.service.js";
import {
  createCustomerSchema,
  updateCustomerSchema,
  createSalesOrderSchema,
  updateSalesOrderSchema,
  costReferenceQuerySchema,
  dispatchSchema,
  settlementSchema,
  recordPaymentSchema,
  voidExecutionSchema,
  listSalesOrdersQuerySchema,
  batchMarginQuerySchema,
} from "../schemas/sales.schema.js";

type FarmParams = { farmId: string };
type IdParams = { farmId: string; id: string };
type ExecutionParams = { farmId: string; executionId: string };
type BatchParams = { farmId: string; batchId: string };

async function adminFarm(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = req.params.farmId;
  if (!(await assertTenant(reply, req.claims!, farmId))) return null;
  if (!(await assertAdmin(reply, req.claims!, farmId))) return null;
  return farmId;
}

// ── Customers ────────────────────────────────────────────────────────────────

export async function listCustomersHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await listCustomers(farmId));
}

export async function getCustomerHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const row = await getCustomer(farmId, req.params.id);
  if (!row) return reply.code(404).send({ error: "Customer not found" });
  return reply.send(row);
}

export async function createCustomerHandler(req: FastifyRequest<{ Params: FarmParams; Body: unknown }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = createCustomerSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  return reply.code(201).send(await createCustomer(farmId, parsed.data));
}

export async function updateCustomerHandler(req: FastifyRequest<{ Params: IdParams; Body: unknown }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = updateCustomerSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const row = await updateCustomer(farmId, req.params.id, parsed.data);
  if (!row) return reply.code(404).send({ error: "Customer not found" });
  return reply.send(row);
}

export async function deleteCustomerHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const ok = await deleteCustomer(farmId, req.params.id);
  if (!ok) return reply.code(404).send({ error: "Customer not found" });
  return reply.code(204).send();
}

// ── Sales orders ─────────────────────────────────────────────────────────────

export async function listSalesOrdersHandler(
  req: FastifyRequest<{ Params: FarmParams; Querystring: Record<string, string> }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = listSalesOrdersQuerySchema.safeParse(req.query);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid query" });
  return reply.send(await listSalesOrders(farmId, parsed.data.status));
}

export async function getSalesOrderHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const row = await getSalesOrder(farmId, req.params.id);
  if (!row) return reply.code(404).send({ error: "Sales order not found" });
  return reply.send(row);
}

export async function createSalesOrderHandler(req: FastifyRequest<{ Params: FarmParams; Body: unknown }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = createSalesOrderSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  return reply.code(201).send(await createSalesOrder(farmId, parsed.data));
}

export async function updateSalesOrderHandler(req: FastifyRequest<{ Params: IdParams; Body: unknown }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = updateSalesOrderSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const row = await updateSalesOrder(farmId, req.params.id, parsed.data);
  if (!row) return reply.code(404).send({ error: "Sales order not found" });
  return reply.send(row);
}

export async function costReferenceHandler(
  req: FastifyRequest<{ Params: IdParams; Querystring: Record<string, string> }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = costReferenceQuerySchema.safeParse(req.query);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid query" });
  return reply.send(await getCostReference(farmId, parsed.data));
}

export async function costReferencePreviewHandler(
  req: FastifyRequest<{ Params: FarmParams; Querystring: Record<string, string> }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = costReferenceQuerySchema.safeParse(req.query);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid query" });
  return reply.send(await getCostReference(farmId, parsed.data));
}

export async function confirmSalesOrderHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const row = await confirmSalesOrder(farmId, req.params.id);
  if (!row) return reply.code(404).send({ error: "Sales order not found" });
  return reply.send(row);
}

export async function cancelSalesOrderHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const row = await cancelSalesOrder(farmId, req.params.id);
  if (!row) return reply.code(404).send({ error: "Sales order not found" });
  return reply.send(row);
}

export async function dispatchHandler(req: FastifyRequest<{ Params: IdParams; Body: unknown }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = dispatchSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.errors[0];
    const path = issue?.path.join(".") ?? "";
    const fieldLabels: Record<string, string> = {
      headCount: "Cabezas a despachar",
      avgWeightKg: "Peso promedio",
      shrinkPct: "Desbaste",
      "gmaGuide.guideNumber": "Nº GMA",
      "gmaGuide.applicantName": "Solicitante",
      "gmaGuide.applicantCi": "C.I. solicitante",
      "gmaGuide.originFarmName": "Granja origen",
      "gmaGuide.destinationName": "Destino",
      "gmaGuide.vehiclePlate": "Placa",
    };
    const label = fieldLabels[path] ?? path;
    const detail = issue?.message ?? "Invalid body";
    return reply.code(400).send({
      error: label ? `${label}: ${detail}` : detail,
      code: "VALIDATION_ERROR",
      field: path || undefined,
    });
  }
  const userId = req.claims?.sub;
  const row = await dispatchSalesOrder(farmId, req.params.id, parsed.data, userId);
  if (!row) return reply.code(404).send({ error: "Sales order not found" });
  return reply.code(201).send(row);
}

export async function gmaPrefillHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const data = await getGmaPrefill(farmId, req.params.id);
  if (!data) return reply.code(404).send({ error: "Sales order not found" });
  return reply.send(data);
}

// ── Executions ───────────────────────────────────────────────────────────────

export async function listExecutionsHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await listExecutions(farmId));
}

export async function getExecutionHandler(req: FastifyRequest<{ Params: ExecutionParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const row = await getExecution(farmId, req.params.executionId);
  if (!row) return reply.code(404).send({ error: "Execution not found" });
  return reply.send(row);
}

export async function createSettlementHandler(
  req: FastifyRequest<{ Params: ExecutionParams; Body: unknown }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = settlementSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const row = await createSettlement(farmId, req.params.executionId, parsed.data);
  if (!row) return reply.code(404).send({ error: "Execution not found" });
  return reply.code(201).send(row);
}

export async function confirmSettlementHandler(
  req: FastifyRequest<{ Params: ExecutionParams; Body: unknown }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const body = req.body as { installmentDueDates?: string[] } | undefined;
  const row = await confirmSettlement(farmId, req.params.executionId, body?.installmentDueDates);
  if (!row) return reply.code(404).send({ error: "Execution or settlement not found" });
  return reply.send(row);
}

export async function recordPaymentHandler(
  req: FastifyRequest<{ Params: ExecutionParams; Body: unknown }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = recordPaymentSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const row = await recordPayment(farmId, req.params.executionId, parsed.data);
  if (!row) return reply.code(404).send({ error: "Execution not found" });
  return reply.code(201).send(row);
}

export async function listReceivablesHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  return reply.send(await listReceivables(farmId));
}

// ── Reports ──────────────────────────────────────────────────────────────────

export async function batchEconomicsHandler(req: FastifyRequest<{ Params: BatchParams }>, reply: FastifyReply) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const row = await getBatchEconomics(farmId, req.params.batchId);
  if (!row) return reply.code(404).send({ error: "Batch not found" });
  return reply.send(row);
}

export async function batchMarginReportHandler(
  req: FastifyRequest<{ Params: FarmParams; Querystring: Record<string, string> }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = batchMarginQuerySchema.safeParse(req.query);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid query" });
  return reply.send(await getBatchMarginReport(farmId, parsed.data.from, parsed.data.to));
}

export async function voidExecutionHandler(
  req: FastifyRequest<{ Params: ExecutionParams; Body: unknown }>,
  reply: FastifyReply,
) {
  const farmId = await adminFarm(req, reply);
  if (!farmId) return;
  const parsed = voidExecutionSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Datos inválidos" });
  const row = await voidExecution(farmId, req.params.executionId, parsed.data.reason, req.claims?.sub);
  if (!row) return reply.code(404).send({ error: "Despacho no encontrado" });
  return reply.send(row);
}
