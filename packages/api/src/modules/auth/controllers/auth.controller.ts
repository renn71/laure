import type { FastifyRequest, FastifyReply } from "fastify";
import { loginSchema, patchProfileSchema, activeFarmSchema } from "../schemas/auth.schema.js";
import * as authService from "../services/auth.service.js";

export async function loginHandler(request: FastifyRequest, reply: FastifyReply) {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }
  const result = await authService.login(parsed.data.email, parsed.data.password);
  return reply.send(result);
}

export async function logoutHandler(_request: FastifyRequest, reply: FastifyReply) {
  return reply.code(204).send();
}

export async function getMeHandler(request: FastifyRequest, reply: FastifyReply) {
  const user = await authService.getMe(request.claims!.sub);
  if (!user) {
    return reply.code(401).send({ error: "User not found" });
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
