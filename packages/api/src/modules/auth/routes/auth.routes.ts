import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../../plugins/require-auth.js";
import {
  loginHandler,
  logoutHandler,
  getMeHandler,
  patchProfileHandler,
  setActiveFarmHandler,
} from "../controllers/auth.controller.js";

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/login", loginHandler);
  fastify.post("/logout", logoutHandler);
  fastify.get("/me", { preHandler: [requireAuth] }, getMeHandler);
  fastify.patch("/me", { preHandler: [requireAuth] }, patchProfileHandler);
  fastify.patch("/me/active-farm", { preHandler: [requireAuth] }, setActiveFarmHandler);
};
