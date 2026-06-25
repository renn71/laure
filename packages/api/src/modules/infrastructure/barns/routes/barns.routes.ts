import type { FastifyPluginAsync } from "fastify";
import {
  listBarnsHandler,
  createBarnHandler,
  getBarnHandler,
  patchBarnHandler,
  deleteBarnHandler,
} from "../controllers/barns.controller.js";

export const barnRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listBarnsHandler);
  fastify.post("/", createBarnHandler);
  fastify.get("/:id", getBarnHandler);
  fastify.patch("/:id", patchBarnHandler);
  fastify.delete("/:id", deleteBarnHandler);
};
