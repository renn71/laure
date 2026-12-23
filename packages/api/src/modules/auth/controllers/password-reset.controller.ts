import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { newPasswordSchema } from "../../../core/password.js";
import { AppError } from "../../../core/errors.js";
import { clientIp, RateLimiter } from "../../../plugins/security.js";
import { requestPasswordReset, resetPassword } from "../services/password-reset.service.js";

const byEmail = new RateLimiter(3, 60 * 60_000);
const byIp = new RateLimiter(20, 60 * 60_000);

function limit(wait: number) {
  if (wait > 0) throw new AppError(429, "Demasiados intentos; espera unos minutos", "RATE_LIMITED");
}

export async function forgotPasswordHandler(request: FastifyRequest, reply: FastifyReply) {
  const { email } = z.object({ email: z.string().email().max(200) }).parse(request.body);
  limit(Math.max(byEmail.hit(email.toLowerCase()), byIp.hit(clientIp(request))));
  // Sin esperar el envío: así el tiempo de respuesta no distingue correos registrados.
  void requestPasswordReset(email).catch((e) => console.error("[password-reset]", e));
  return reply.send({ ok: true });
}

export async function resetPasswordHandler(request: FastifyRequest, reply: FastifyReply) {
  limit(byIp.hit(clientIp(request)));
  const data = z.object({ token: z.string().min(32).max(128), password: newPasswordSchema }).parse(request.body);
  await resetPassword(data.token, data.password);
  return reply.send({ ok: true });
}
