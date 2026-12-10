import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant } from "../../../core/route-authz.js";
import { addServiceSchema, createCycleSchema, fosterSchema,
  pigletDeathSchema, patchCycleSchema, pregnancyCheckSchema } from "../schemas/reproductive-cycles.schema.js";
import { getCycleCost } from "../services/cycle-cost.service.js";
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
  const cycle = await service.patchCycle(farmId, animalId, cycleId, parsed.data, request.claims!.sub);
  return cycle;
}

export async function fosterHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId, cycleId } = request.params as { farmId: string; animalId: string; cycleId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = fosterSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const transfer = await service.transferPiglets(farmId, animalId, cycleId, parsed.data, request.claims!.sub);
  return reply.code(201).send(transfer);
}

export async function pigletDeathHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId, cycleId } = request.params as { farmId: string; animalId: string; cycleId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = pigletDeathSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Datos inválidos", details: parsed.error.flatten() });
  return reply.code(201).send(await service.recordPigletDeaths(farmId, animalId, cycleId, parsed.data, request.claims!.sub));
}

export async function cycleCostHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, cycleId } = request.params as { farmId: string; animalId: string; cycleId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return getCycleCost(farmId, cycleId);
}

export async function addServiceHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId, cycleId } = request.params as { farmId: string; animalId: string; cycleId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = addServiceSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Datos inválidos", details: parsed.error.flatten() });
  return reply.code(201).send(await service.addService(farmId, animalId, cycleId, parsed.data, request.claims!.sub));
}

export async function pregnancyCheckHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, animalId, cycleId } = request.params as { farmId: string; animalId: string; cycleId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = pregnancyCheckSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Datos inválidos", details: parsed.error.flatten() });
  return service.recordPregnancyCheck(farmId, animalId, cycleId, parsed.data, request.claims!.sub);
}
