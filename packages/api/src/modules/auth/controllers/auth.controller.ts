import type { FastifyRequest, FastifyReply } from "fastify";
import { loginSchema, patchProfileSchema, activeFarmSchema, changePasswordSchema } from "../schemas/auth.schema.js";
import * as authService from "../services/auth.service.js";
import { AppError } from "../../../core/errors.js";
import { assertLoginAllowed, recordLoginFailure, recordLoginSuccess } from "../../../plugins/security.js";

export async function loginHandler(request: FastifyRequest, reply: FastifyReply) {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }
  const { email, password } = parsed.data;
  assertLoginAllowed(request, email);
  try {
    const result = await authService.login(email, password);
    recordLoginSuccess(request, email);
    return reply.send(result);
  } catch (e) {
    if (e instanceof AppError && e.code === "LOGIN_FAILED") recordLoginFailure(request, email);
    throw e;
  }
}

export async function changePasswordHandler(request: FastifyRequest, reply: FastifyReply) {
  const parsed = changePasswordSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }
  const session = await authService.changePassword(request.claims!.sub, parsed.data.currentPassword, parsed.data.newPassword);
  return reply.send(session);
}

/** El token vive en el cliente; cerrar sesión en un dispositivo es borrarlo allí. */
export async function logoutHandler(_request: FastifyRequest, reply: FastifyReply) {
  return reply.code(204).send();
}

/** Cierra la sesión en todos los dispositivos (invalida todos los tokens emitidos). */
export async function logoutAllHandler(request: FastifyRequest, reply: FastifyReply) {
  await authService.logoutAll(request.claims!.sub);
  return reply.code(204).send();
}

export async function getMeHandler(request: FastifyRequest, reply: FastifyReply) {
  const user = await authService.getMe(request.claims!.sub);
  if (!user) {
    return reply.code(401).send({ error: "Usuario no encontrado", code: "USER_NOT_FOUND" });
  }
  return user;
}

export async function patchProfileHandler(request: FastifyRequest, reply: FastifyReply) {
  const parsed = patchProfileSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }
  const result = await authService.patchProfile(request.claims!.sub, parsed.data);
  return reply.send(result);
}

export async function setActiveFarmHandler(request: FastifyRequest, reply: FastifyReply) {
  const parsed = activeFarmSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }
  const result = await authService.setActiveFarm(request.claims!.sub, parsed.data.farmId);
  return reply.send(result);
}

export async function refreshHandler(request: FastifyRequest, reply: FastifyReply) {
  return reply.send(await authService.refreshSession(request.claims!.sub));
}
