import { getBatchPerformance } from "../services/batch-performance.service.js";
import type { FastifyRequest, FastifyReply } from "fastify";
import {
  listBatches,
  createBatch,
  createWeaningBatch,
  getBatch,
  patchBatch,
  transferBatch,
  splitBatch,
  closeBatch,
  addBatchWeight,
  recordBatchMortality,
  listBatchWeights,
  deleteBatchWeight,
  getBatchActivityLog,
  listPendingWeanings,
} from "../services/batches.service.js";
import {
  createBatchSchema,
  weaningSchema,
  patchBatchSchema,
  transferBatchSchema,
  splitBatchSchema,
  closeBatchSchema,
  addBatchWeightSchema,
  batchEventSchema,
  listBatchesQuerySchema,
} from "../schemas/batches.schema.js";
import { AppError } from "../../../core/errors.js";

type FarmParams = { farmId: string };
type BatchParams = { farmId: string; id: string };
type WeightParams = { farmId: string; id: string; wid: string };

export async function listBatchesHandler(req: FastifyRequest<{ Params: FarmParams; Querystring: Record<string, string> }>, reply: FastifyReply) {
  const parsed = listBatchesQuerySchema.safeParse(req.query);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid query" });
  const rows = await listBatches(req.params.farmId, parsed.data);
  return reply.send(rows);
}

export async function createBatchHandler(req: FastifyRequest<{ Params: FarmParams; Body: unknown }>, reply: FastifyReply) {
  const parsed = createBatchSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const userId = req.claims?.sub;
  const batch = await createBatch(req.params.farmId, parsed.data, userId);
  return reply.code(201).send(batch);
}

export async function createWeaningHandler(req: FastifyRequest<{ Params: FarmParams; Body: unknown }>, reply: FastifyReply) {
  const parsed = weaningSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const userId = req.claims?.sub;
  const batch = await createWeaningBatch(req.params.farmId, parsed.data, userId);
  return reply.code(201).send(batch);
}

export async function getBatchHandler(req: FastifyRequest<{ Params: BatchParams }>, reply: FastifyReply) {
  const batch = await getBatch(req.params.farmId, req.params.id);
  if (!batch) return reply.code(404).send({ error: "Batch not found" });
  return reply.send(batch);
}

export async function patchBatchHandler(req: FastifyRequest<{ Params: BatchParams; Body: unknown }>, reply: FastifyReply) {
  const parsed = patchBatchSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const batch = await patchBatch(req.params.farmId, req.params.id, parsed.data);
  if (!batch) return reply.code(404).send({ error: "Batch not found" });
  return reply.send(batch);
}

export async function transferBatchHandler(req: FastifyRequest<{ Params: BatchParams; Body: unknown }>, reply: FastifyReply) {
  const parsed = transferBatchSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const userId = req.claims?.sub;
  const batch = await transferBatch(req.params.farmId, req.params.id, parsed.data, userId);
  if (!batch) return reply.code(404).send({ error: "Batch not found" });
  return reply.send(batch);
}

export async function splitBatchHandler(req: FastifyRequest<{ Params: BatchParams; Body: unknown }>, reply: FastifyReply) {
  const parsed = splitBatchSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const userId = req.claims?.sub;
  const batch = await splitBatch(req.params.farmId, req.params.id, parsed.data, userId);
  if (!batch) return reply.code(404).send({ error: "Batch not found" });
  return reply.code(201).send(batch);
}

export async function closeBatchHandler(req: FastifyRequest<{ Params: BatchParams; Body: unknown }>, reply: FastifyReply) {
  const parsed = closeBatchSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const userId = req.claims?.sub;
  const batch = await closeBatch(req.params.farmId, req.params.id, parsed.data, userId);
  if (!batch) return reply.code(404).send({ error: "Batch not found" });
  return reply.send(batch);
}

export async function addBatchWeightHandler(req: FastifyRequest<{ Params: BatchParams; Body: unknown }>, reply: FastifyReply) {
  const parsed = addBatchWeightSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const userId = req.claims?.sub;
  const record = await addBatchWeight(req.params.farmId, req.params.id, parsed.data, userId);
  if (!record) return reply.code(404).send({ error: "Batch not found" });
  return reply.code(201).send(record);
}

export async function recordBatchEventHandler(req: FastifyRequest<{ Params: BatchParams; Body: unknown }>, reply: FastifyReply) {
  const parsed = batchEventSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Invalid body" });
  const userId = req.claims?.sub;
  try {
    const batch = await recordBatchMortality(req.params.farmId, req.params.id, parsed.data, userId);
    if (!batch) return reply.code(404).send({ error: "Batch not found" });
    return reply.send(batch);
  } catch (e) {
    if (e instanceof AppError) {
      return reply.code(e.status).send({ error: e.message, code: e.code });
    }
    throw e;
  }
}

export async function listBatchWeightsHandler(req: FastifyRequest<{ Params: BatchParams }>, reply: FastifyReply) {
  const records = await listBatchWeights(req.params.farmId, req.params.id);
  if (!records) return reply.code(404).send({ error: "Batch not found" });
  return reply.send(records);
}

export async function deleteBatchWeightHandler(req: FastifyRequest<{ Params: WeightParams }>, reply: FastifyReply) {
  const userId = req.claims?.sub;
  const ok = await deleteBatchWeight(req.params.farmId, req.params.id, req.params.wid, userId);
  if (!ok) return reply.code(404).send({ error: "Weight record not found" });
  return reply.code(204).send();
}

export async function getBatchActivityLogHandler(req: FastifyRequest<{ Params: BatchParams }>, reply: FastifyReply) {
  const log = await getBatchActivityLog(req.params.farmId, req.params.id);
  if (!log) return reply.code(404).send({ error: "Batch not found" });
  return reply.send(log);
}

export async function listPendingWeaningsHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const rows = await listPendingWeanings(req.params.farmId);
  return reply.send(rows);
}

export async function getBatchPerformanceHandler(req: FastifyRequest<{ Params: BatchParams }>, reply: FastifyReply) {
  const row = await getBatchPerformance(req.params.farmId, req.params.id);
  if (!row) return reply.code(404).send({ error: "Lote no encontrado" });
  return reply.send(row);
}
