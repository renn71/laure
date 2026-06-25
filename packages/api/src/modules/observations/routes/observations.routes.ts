import type { FastifyPluginAsync } from "fastify";
import {
  listObservationsHandler,
  createObservationHandler,
  deleteObservationHandler,
} from "../controllers/observations.controller.js";

export const observationsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listObservationsHandler);
  fastify.post("/", createObservationHandler);
  fastify.delete("/:id", deleteObservationHandler);
};
