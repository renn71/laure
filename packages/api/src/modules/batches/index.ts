import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant } from "../../core/route-authz.js";
import { batchesRoutes } from "./routes/batches.routes.js";

export const batchesModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  // Defensa en profundidad: además del guardia global, todo handler de lotes exige pertenecer a la granja activa.
  fastify.addHook("preHandler", async (req, reply) => {
    const { farmId } = req.params as { farmId?: string };
    if (!farmId || !(await assertTenant(reply, req.claims!, farmId))) return reply;
  });
  fastify.register(batchesRoutes, { prefix: "/:farmId/batches" });
};
