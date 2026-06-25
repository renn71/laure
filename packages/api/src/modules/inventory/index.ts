import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { inventoryRoutes } from "./routes/inventory.routes.js";

export const inventoryModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(inventoryRoutes, { prefix: "/:farmId" });
};
