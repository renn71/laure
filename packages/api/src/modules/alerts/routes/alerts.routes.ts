import type { FastifyPluginAsync } from "fastify";
import { listAlertsHandler, markAlertReadHandler } from "../controllers/alerts.controller.js";

export const alertsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listAlertsHandler);
  fastify.patch("/:id/read", markAlertReadHandler);
};
