import type { FastifyPluginAsync } from "fastify";
import {
  listBarnsHandler,
  createBarnHandler,
  getBarnHandler,
  patchBarnHandler,
  arrangeBarnHandler,
  deleteBarnHandler,
} from "../controllers/barns.controller.js";

export const barnRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listBarnsHandler);
  fastify.post("/", createBarnHandler);
  fastify.get("/:id", getBarnHandler);
  fastify.patch("/:id", patchBarnHandler);
  fastify.post("/:id/arrange", arrangeBarnHandler);
  fastify.delete("/:id", deleteBarnHandler);
};
