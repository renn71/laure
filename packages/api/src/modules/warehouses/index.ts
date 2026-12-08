import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { warehousesRoutes } from "./routes/warehouses.routes.js";

export { warehousesAdminModule } from "./admin.js";

export const warehousesModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(warehousesRoutes, { prefix: "/:farmId" });
};
