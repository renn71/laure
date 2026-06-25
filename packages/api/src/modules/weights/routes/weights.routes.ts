import type { FastifyPluginAsync } from "fastify";
import { listWeightsHandler, addWeightHandler, deleteWeightHandler } from "../controllers/weights.controller.js";

export const weightsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/:animalId/weights", listWeightsHandler);
  fastify.post("/:animalId/weights", addWeightHandler);
  fastify.delete("/:animalId/weights/:wid", deleteWeightHandler);
};
