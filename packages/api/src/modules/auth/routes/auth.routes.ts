import type { FastifyPluginAsync } from "fastify";
import { requireAuth } from "../../../plugins/require-auth.js";
import {
  loginHandler,
  logoutHandler,
  getMeHandler,
  patchProfileHandler,
  setActiveFarmHandler,
  changePasswordHandler,
  logoutAllHandler,
  refreshHandler,
} from "../controllers/auth.controller.js";

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post("/login", loginHandler);
  fastify.post("/logout", logoutHandler);
  fastify.post("/logout-all", { preHandler: [requireAuth] }, logoutAllHandler);
  fastify.post("/refresh", { preHandler: [requireAuth] }, refreshHandler);
  fastify.get("/me", { preHandler: [requireAuth] }, getMeHandler);
  fastify.patch("/me", { preHandler: [requireAuth] }, patchProfileHandler);
  fastify.post("/me/password", { preHandler: [requireAuth] }, changePasswordHandler);
  fastify.patch("/me/active-farm", { preHandler: [requireAuth] }, setActiveFarmHandler);
};
