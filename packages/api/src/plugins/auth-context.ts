import type { FastifyInstance } from "fastify";
import { verifyAccessToken } from "../core/jwt.js";
import { isSessionValid } from "../core/session.js";

/**
 * Lee el token Bearer y deja `request.claims` si es válido y la sesión no fue revocada
 * (contraseña cambiada, sesiones cerradas o cuenta desactivada). Sin token o inválido no corta: lo hace `requireAuth`.
 */
export async function registerAuthContext(fastify: FastifyInstance): Promise<void> {
  fastify.addHook("onRequest", async (request) => {
    const h = request.headers.authorization;
    if (!h?.startsWith("Bearer ")) return;
    const token = h.slice(7).trim();
    try {
      const claims = verifyAccessToken(token);
      request.claims = (await isSessionValid(claims.sub, claims.tv)) ? claims : undefined;
      if (!request.claims) request.sessionRevoked = true;
    } catch {
      request.claims = undefined;
    }
  });
}
