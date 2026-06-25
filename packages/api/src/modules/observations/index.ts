import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { observationsRoutes } from "./routes/observations.routes.js";

export const observationsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(observationsRoutes, { prefix: "/:farmId/observations" });
};
