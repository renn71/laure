import type { FastifyPluginAsync } from "fastify";

export const healthModule: FastifyPluginAsync = async (fastify) => {
  fastify.get("/health", async () => ({
    ok: true,
    timestamp: new Date().toISOString(),
  }));
};
