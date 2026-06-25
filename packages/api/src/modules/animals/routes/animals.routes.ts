import type { FastifyPluginAsync } from "fastify";
import {
  listAnimalsHandler,
  createAnimalHandler,
  getAnimalHandler,
  patchAnimalHandler,
  deleteAnimalHandler,
  transitionStatusHandler,
  moveAnimalHandler,
  getLocationHistoryHandler,
  getAnimalTreatmentsHandler,
  getActivityLogHandler,
} from "../controllers/animals.controller.js";

export const animalsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listAnimalsHandler);
  fastify.post("/", createAnimalHandler);
  fastify.get("/:id", getAnimalHandler);
  fastify.patch("/:id", patchAnimalHandler);
  fastify.delete("/:id", deleteAnimalHandler);
  fastify.post("/:id/status", transitionStatusHandler);
  fastify.post("/:id/move", moveAnimalHandler);
  fastify.get("/:id/location-history", getLocationHistoryHandler);
  fastify.get("/:id/treatments", getAnimalTreatmentsHandler);
  fastify.get("/:id/activity", getActivityLogHandler);
};
