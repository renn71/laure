import type { FastifyReply, FastifyRequest } from "fastify";
import { verifyAccessToken } from "../core/jwt.js";

export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const h = request.headers.authorization;
  if (!h?.startsWith("Bearer ")) {
    return reply.code(401).send({ error: "Unauthorized", code: "UNAUTHORIZED" });
  }
  try {
    request.claims = verifyAccessToken(h.slice(7).trim());
  } catch {
    return reply.code(401).send({ error: "Invalid token", code: "INVALID_TOKEN" });
  }
}
