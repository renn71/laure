import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant } from "../../../core/route-authz.js";
import { createCycleSchema, patchCycleSchema } from "../schemas/reproductive-cycles.schema.js";
import * as service from "../services/reproductive-cycles.service.js";

export async function listCyclesHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId } = request.params as { farmId: string; animalId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const cycles = await service.listCycles(farmId, animalId);
  return cycles;
}

export async function getActiveCycleHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId } = request.params as { farmId: string; animalId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const cycle = await service.getActiveCycleForRoute(farmId, animalId);
  if (!cycle) return reply.code(404).send({ error: "No active cycle" });
  return cycle;
}

export async function createCycleHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId } = request.params as { farmId: string; animalId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = createCycleSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const cycle = await service.createCycle(farmId, animalId, parsed.data);
  return reply.code(201).send(cycle);
}

export async function patchCycleHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId, cycleId } = request.params as { farmId: string; animalId: string; cycleId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = patchCycleSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const cycle = await service.patchCycle(farmId, animalId, cycleId, parsed.data);
  return cycle;
}
