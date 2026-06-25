import type { FastifyPluginAsync } from "fastify";
import { authRoutes } from "./routes/auth.routes.js";

export const authModule: FastifyPluginAsync = async (fastify) => {
  await fastify.register(authRoutes);
};
