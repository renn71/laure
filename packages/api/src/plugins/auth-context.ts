import type { FastifyInstance } from "fastify";
import { verifyAccessToken } from "../core/jwt.js";

/** Reads Bearer token and sets `request.claims` when valid; ignores missing or invalid tokens. */
export async function registerAuthContext(fastify: FastifyInstance): Promise<void> {
  fastify.addHook("onRequest", async (request) => {
    const h = request.headers.authorization;
    if (!h?.startsWith("Bearer ")) return;
    const token = h.slice(7).trim();
    try {
      request.claims = verifyAccessToken(token);
    } catch {
      request.claims = undefined;
    }
  });
}
