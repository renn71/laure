import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { batchesRoutes } from "./routes/batches.routes.js";

export const batchesModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  fastify.register(batchesRoutes, { prefix: "/:farmId/batches" });
};
