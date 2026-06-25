import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant, assertAdmin } from "../../../../core/route-authz.js";
import { envSchema } from "../schemas/environments.schema.js";
import * as envService from "../services/environments.service.js";

export async function listEnvironmentsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return envService.listEnvironments(farmId);
}

export async function createEnvironmentHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = envSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const env = await envService.createEnvironment(farmId, parsed.data);
  return reply.code(201).send(env);
}

export async function getEnvironmentHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const env = await envService.getEnvironment(farmId, id);
  if (!env) return reply.code(404).send({ error: "Not found" });
  return env;
}

export async function patchEnvironmentHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = envSchema.partial().safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  return envService.patchEnvironment(farmId, id, parsed.data);
}

export async function deleteEnvironmentHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  await envService.deleteEnvironment(farmId, id);
  return reply.code(204).send();
}
