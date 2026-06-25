import type { FastifyInstance } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { foodRoutes } from "./routes/food.routes.js";

export async function foodModule(fastify: FastifyInstance) {
  fastify.addHook("preHandler", requireAuth);
  await fastify.register(foodRoutes);
}
