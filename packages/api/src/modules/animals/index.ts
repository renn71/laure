import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { animalsRoutes } from "./routes/animals.routes.js";

export const animalsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(animalsRoutes, { prefix: "/:farmId/animals" });
};
