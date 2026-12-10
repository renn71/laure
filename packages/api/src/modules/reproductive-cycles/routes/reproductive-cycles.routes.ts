import type { FastifyPluginAsync } from "fastify";
import {
  listCyclesHandler,
  getActiveCycleHandler,
  createCycleHandler,
  patchCycleHandler,
  fosterHandler,
  pigletDeathHandler,
  cycleCostHandler,
  addServiceHandler,
  pregnancyCheckHandler,
} from "../controllers/reproductive-cycles.controller.js";

export const reproductiveCyclesRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listCyclesHandler);
  fastify.post("/", createCycleHandler);
  fastify.get("/active", getActiveCycleHandler);
  fastify.patch("/:cycleId", patchCycleHandler);
  fastify.post("/:cycleId/foster", fosterHandler);
  fastify.post("/:cycleId/piglet-deaths", pigletDeathHandler);
  fastify.post("/:cycleId/services", addServiceHandler);
  fastify.post("/:cycleId/pregnancy-check", pregnancyCheckHandler);
  fastify.get("/:cycleId/cost", cycleCostHandler);
};
