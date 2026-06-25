import type { FastifyPluginAsync } from "fastify";
import {
  listPensHandler,
  getPenByCodeHandler,
  getPenHandler,
  patchPenHandler,
} from "../controllers/pens.controller.js";

export const penRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listPensHandler);
  fastify.get("/by-code/:code", getPenByCodeHandler);
  fastify.get("/:id", getPenHandler);
  fastify.patch("/:id", patchPenHandler);
};
