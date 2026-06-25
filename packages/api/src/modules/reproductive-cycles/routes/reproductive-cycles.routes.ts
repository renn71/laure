import type { FastifyPluginAsync } from "fastify";
import {
  listCyclesHandler,
  getActiveCycleHandler,
  createCycleHandler,
  patchCycleHandler,
} from "../controllers/reproductive-cycles.controller.js";

export const reproductiveCyclesRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listCyclesHandler);
  fastify.post("/", createCycleHandler);
  fastify.get("/active", getActiveCycleHandler);
  fastify.patch("/:cycleId", patchCycleHandler);
};
