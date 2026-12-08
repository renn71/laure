import type { FastifyPluginAsync } from "fastify";
import {
  listObservationsHandler,
  createObservationHandler,
  deleteObservationHandler,
} from "../controllers/observations.controller.js";
import { PHOTO_BODY_LIMIT } from "../../../lib/photos.js";

export const observationsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listObservationsHandler);
  fastify.post("/", { bodyLimit: PHOTO_BODY_LIMIT }, createObservationHandler);
  fastify.delete("/:id", deleteObservationHandler);
};
