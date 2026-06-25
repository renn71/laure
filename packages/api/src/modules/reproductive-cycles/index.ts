import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { reproductiveCyclesRoutes } from "./routes/reproductive-cycles.routes.js";

export const reproductiveCyclesModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(reproductiveCyclesRoutes, { prefix: "/:farmId/animals/:animalId/cycles" });
};
