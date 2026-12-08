import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant, assertAdmin } from "../../../../core/route-authz.js";
import { sitePlanSchema } from "../schemas/site-plan.schema.js";
import * as service from "../services/site-plan.service.js";

export async function getSitePlanHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return service.getSitePlan(farmId);
}

export async function putSitePlanHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = sitePlanSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  return service.saveSitePlan(farmId, parsed.data);
}
