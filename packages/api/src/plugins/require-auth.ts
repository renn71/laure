import type { FastifyReply, FastifyRequest } from "fastify";

/** Exige sesión válida. El token lo valida `auth-context` (firma, vigencia y revocación). */
export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (request.claims) return;
  const h = request.headers.authorization;
  if (!h?.startsWith("Bearer ")) {
    return reply.code(401).send({ error: "Unauthorized", code: "UNAUTHORIZED" });
  }
  if (request.sessionRevoked) {
    return reply.code(401).send({ error: "Sesión cerrada", code: "SESSION_REVOKED" });
  }
  return reply.code(401).send({ error: "Invalid token", code: "INVALID_TOKEN" });
}
