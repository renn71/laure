import type { FastifyPluginAsync } from "fastify";
import {
  listEnvironmentsHandler,
  createEnvironmentHandler,
  getEnvironmentHandler,
  patchEnvironmentHandler,
  deleteEnvironmentHandler,
} from "../controllers/environments.controller.js";

export const environmentRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", listEnvironmentsHandler);
  fastify.post("/", createEnvironmentHandler);
  fastify.get("/:id", getEnvironmentHandler);
  fastify.patch("/:id", patchEnvironmentHandler);
  fastify.delete("/:id", deleteEnvironmentHandler);
};
