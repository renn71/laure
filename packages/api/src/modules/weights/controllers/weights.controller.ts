import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant, assertAdmin } from "../../../core/route-authz.js";
import { createWeightSchema } from "../schemas/weights.schema.js";
import * as weightsService from "../services/weights.service.js";

export async function listWeightsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId } = request.params as { farmId: string; animalId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const result = await weightsService.listWeights(farmId, animalId);
  if (!result) return reply.code(404).send({ error: "Animal not found" });
  return result;
}

export async function addWeightHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId } = request.params as { farmId: string; animalId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = createWeightSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const result = await weightsService.addWeight(farmId, animalId, request.claims!.sub, parsed.data);
  if (!result) return reply.code(404).send({ error: "Animal not found" });
  return reply.code(201).send(result);
}

export async function deleteWeightHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId, wid } = request.params as { farmId: string; animalId: string; wid: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const deleted = await weightsService.deleteWeight(farmId, animalId, wid);
  if (!deleted) return reply.code(404).send({ error: "Not found" });
  return reply.code(204).send();
}
