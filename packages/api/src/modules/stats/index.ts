import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant } from "../../core/route-authz.js";
import { getFarmStats } from "./stats.service.js";

async function statsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return getFarmStats(farmId);
}

export const statsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  fastify.get("/:farmId/stats", statsHandler);
};
