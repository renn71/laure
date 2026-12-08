import type { FastifyPluginAsync } from "fastify";
import { getSitePlanHandler, putSitePlanHandler } from "../controllers/site-plan.controller.js";

export const sitePlanRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", getSitePlanHandler);
  fastify.put("/", putSitePlanHandler);
};
