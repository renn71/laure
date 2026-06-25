import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { weightsRoutes } from "./routes/weights.routes.js";

export const weightsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(weightsRoutes, { prefix: "/:farmId/animals" });
};
