import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../../plugins/require-auth.js";
import {
  listMyFarmsHandler,
  listFarmUsersHandler,
  createFarmUserHandler,
  patchFarmUserHandler,
} from "../controllers/farms.controller.js";

export const farmsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/mine", { preHandler: [requireAuth] }, listMyFarmsHandler);
  fastify.get("/:farmId/users", listFarmUsersHandler);
  fastify.post("/:farmId/users", createFarmUserHandler);
  fastify.patch("/:farmId/users/:membershipId", patchFarmUserHandler);
};
