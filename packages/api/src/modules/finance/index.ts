import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { financeRoutes } from "./routes/finance.routes.js";

export const financeModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  fastify.register(financeRoutes, { prefix: "/:farmId" });
};
