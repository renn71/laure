import type { FastifyPluginAsync } from "fastify";
import {
  createFarmHandler,
  listFarmsHandler,
  listFarmUsersHandler,
  createFarmUserHandler,
  patchFarmUserHandler,
} from "../controllers/admin.controller.js";

export const adminRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/farms", createFarmHandler);
  fastify.get("/farms", listFarmsHandler);
  fastify.get("/farms/:farmId/users", listFarmUsersHandler);
  fastify.post("/farms/:farmId/users", createFarmUserHandler);
  fastify.patch("/farms/:farmId/users/:membershipId", patchFarmUserHandler);
};
