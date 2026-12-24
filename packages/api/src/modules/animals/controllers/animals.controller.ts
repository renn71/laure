import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant, assertAdmin } from "../../../core/route-authz.js";
import { createAnimalSchema, patchAnimalSchema, statusTransitionSchema, moveAnimalSchema, sellAnimalSchema, importAnimalsSchema } from "../schemas/animals.schema.js";
import { getFarmAccess } from "../../../core/access.js";
import { animalListScope } from "../../../core/animal-access.js";
import * as animalsService from "../services/animals.service.js";
import { importAnimals } from "../services/import.service.js";

export async function listAnimalsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const query = request.query as { type?: string; status?: string; penId?: string; search?: string };
  const access = await getFarmAccess(request.claims!.sub, farmId);
  return animalsService.listAnimals(farmId, query, animalListScope(access?.permissions ?? []));
}

export async function createAnimalHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = createAnimalSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const animal = await animalsService.createAnimal(farmId, parsed.data, request.claims!.sub);
  return reply.code(201).send(animal);
}

export async function importAnimalsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = importAnimalsSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  return importAnimals(farmId, parsed.data.csv, parsed.data.dryRun, request.claims!.sub);
}

export async function getAnimalHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const animal = await animalsService.getAnimal(farmId, id);
  if (!animal) return reply.code(404).send({ error: "Not found" });
  return animal;
}

export async function patchAnimalHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = patchAnimalSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const result = await animalsService.patchAnimal(farmId, id, parsed.data, request.claims!.sub);
  if (!result) return reply.code(404).send({ error: "Not found" });
  return result;
}

export async function deleteAnimalHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const deleted = await animalsService.deleteAnimal(farmId, id);
  if (!deleted) return reply.code(404).send({ error: "Not found" });
  return reply.code(204).send();
}

export async function transitionStatusHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = statusTransitionSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const result = await animalsService.transitionStatus(farmId, id, parsed.data, request.claims!.sub);
  if (!result) return reply.code(404).send({ error: "Not found" });
  return result;
}

export async function moveAnimalHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = moveAnimalSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const result = await animalsService.moveAnimal(farmId, id, parsed.data, request.claims!.sub);
  if (!result) return reply.code(404).send({ error: "Not found" });
  return result;
}

export async function getLocationHistoryHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const history = await animalsService.getLocationHistory(farmId, id);
  if (!history) return reply.code(404).send({ error: "Not found" });
  return history;
}

export async function getAnimalTreatmentsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const treatments = await animalsService.getAnimalTreatments(farmId, id);
  if (!treatments) return reply.code(404).send({ error: "Not found" });
  return treatments;
}

export async function getActivityLogHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const log = await animalsService.getActivityLog(farmId, id);
  if (!log) return reply.code(404).send({ error: "Not found" });
  return log;
}

export async function sellAnimalHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = sellAnimalSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: parsed.error.errors[0]?.message ?? "Datos inválidos", details: parsed.error.flatten() });
  const result = await animalsService.sellAnimal(farmId, id, parsed.data, request.claims!.sub);
  if (!result) return reply.code(404).send({ error: "Animal no encontrado" });
  return reply.code(201).send(result);
}

export async function listAnimalSalesHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const q = request.query as { from?: string; to?: string };
  const from = q.from && !isNaN(Date.parse(q.from)) ? new Date(q.from) : undefined;
  const to = q.to && !isNaN(Date.parse(q.to)) ? new Date(q.to) : undefined;
  return animalsService.listAnimalSales(farmId, from, to);
}
