import type { FastifyRequest, FastifyReply } from "fastify";
import { loginSchema, patchProfileSchema, activeFarmSchema, changePasswordSchema } from "../schemas/auth.schema.js";
import * as authService from "../services/auth.service.js";
import { AppError } from "../../../core/errors.js";
import { assertLoginAllowed, passwordChecks, recordLoginFailure, recordLoginSuccess } from "../../../plugins/security.js";

export async function loginHandler(request: FastifyRequest, reply: FastifyReply) {
  const parsed = { data: loginSchema.parse(request.body) };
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
  const parsed = { data: changePasswordSchema.parse(request.body) };
  // Con una sesión abierta ajena (celular prestado) no se puede ir probando la contraseña actual.
  const userId = request.claims!.sub;
  passwordChecks.assertAllowed(userId);
  try {
    const session = await authService.changePassword(userId, parsed.data.currentPassword, parsed.data.newPassword);
    passwordChecks.clear(userId);
    return reply.send(session);
  } catch (e) {
    if (e instanceof AppError && e.code === "WRONG_PASSWORD") passwordChecks.fail(userId);
    throw e;
  }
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
  const parsed = { data: patchProfileSchema.parse(request.body) };
  const result = await authService.patchProfile(request.claims!.sub, parsed.data);
  return reply.send(result);
}

export async function setActiveFarmHandler(request: FastifyRequest, reply: FastifyReply) {
  const parsed = { data: activeFarmSchema.parse(request.body) };
  const result = await authService.setActiveFarm(request.claims!.sub, parsed.data.farmId);
  return reply.send(result);
}

export async function refreshHandler(request: FastifyRequest, reply: FastifyReply) {
  return reply.send(await authService.refreshSession(request.claims!.sub));
}
