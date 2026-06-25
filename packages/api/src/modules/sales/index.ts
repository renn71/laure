import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { salesRoutes } from "./routes/sales.routes.js";

export const salesModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  fastify.register(salesRoutes, { prefix: "/:farmId" });
};
