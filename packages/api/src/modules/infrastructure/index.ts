import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { environmentRoutes } from "./environments/routes/environments.routes.js";
import { barnRoutes } from "./barns/routes/barns.routes.js";
import { penRoutes } from "./pens/routes/pens.routes.js";
import { sitePlanRoutes } from "./site-plan/routes/site-plan.routes.js";

export const infrastructureModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(environmentRoutes, { prefix: "/:farmId/environments" });
  await fastify.register(barnRoutes, { prefix: "/:farmId/barns" });
  await fastify.register(penRoutes, { prefix: "/:farmId/pens" });
  await fastify.register(sitePlanRoutes, { prefix: "/:farmId/site-plan" });
};
