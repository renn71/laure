import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { alertsRoutes } from "./routes/alerts.routes.js";

export const alertsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(alertsRoutes, { prefix: "/:farmId/alerts" });
};
