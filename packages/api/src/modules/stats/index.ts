import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant } from "../../core/route-authz.js";
import { getFarmStats } from "./stats.service.js";
import { getMotherProductivity } from "./mother-productivity.service.js";
import { getBoarPerformance } from "./boar-performance.service.js";
import { getBenchmark } from "./benchmark.service.js";
import { getMortalityRegister } from "./mortality.service.js";

async function statsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return getFarmStats(farmId);
}

export const statsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  fastify.get("/:farmId/stats", statsHandler);
  fastify.get("/:farmId/stats/boar-performance", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    return getBoarPerformance(farmId);
  });
  fastify.get("/:farmId/stats/mortality", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const q = request.query as { from?: string; to?: string };
    const to = q.to && !isNaN(Date.parse(q.to)) ? new Date(q.to) : new Date();
    const from = q.from && !isNaN(Date.parse(q.from)) ? new Date(q.from) : new Date(to.getTime() - 90 * 24 * 60 * 60 * 1000);
    return getMortalityRegister(farmId, from, to);
  });
  fastify.get("/:farmId/stats/benchmark", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    return getBenchmark(farmId);
  });
  fastify.get("/:farmId/stats/mother-productivity", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    return getMotherProductivity(farmId);
  });
};
