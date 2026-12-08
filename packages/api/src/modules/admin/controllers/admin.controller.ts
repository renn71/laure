import type { FastifyRequest, FastifyReply } from "fastify";
import { assertSuperAdmin } from "../../../core/authz.js";
import { createFarmSchema, createFarmUserSchema, patchFarmUserSchema } from "../schemas/admin.schema.js";
import * as adminService from "../services/admin.service.js";
import { z } from "zod";
import { prisma } from "@greeet/database";
import { forgetSession, revokeUserSessions } from "../../../core/session.js";
import { invalidateAccess } from "../../../core/access.js";

async function guardSuper(reply: FastifyReply, userId: string): Promise<boolean> {
  try {
    await assertSuperAdmin(userId);
    return false;
  } catch (e: unknown) {
    const er = e as { status?: number; message?: string };
    if (er.status === 403 || er.message === "FORBIDDEN_SUPERADMIN") {
      await reply.code(403).send({ error: "Forbidden", code: "SUPERADMIN_ONLY" });
      return true;
    }
    throw e;
  }
}

export async function createFarmHandler(request: FastifyRequest, reply: FastifyReply) {
  if (await guardSuper(reply, request.claims!.sub)) return;

  const parsed = createFarmSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }

  const result = await adminService.createFarm(parsed.data);
  return reply.code(201).send(result);
}

export async function listFarmsHandler(request: FastifyRequest, reply: FastifyReply) {
  if (await guardSuper(reply, request.claims!.sub)) return;
  return adminService.listFarms();
}

export async function listFarmUsersHandler(request: FastifyRequest, reply: FastifyReply) {
  if (await guardSuper(reply, request.claims!.sub)) return;
  const { farmId } = request.params as { farmId: string };
  return adminService.listFarmUsers(farmId);
}

export async function createFarmUserHandler(request: FastifyRequest, reply: FastifyReply) {
  if (await guardSuper(reply, request.claims!.sub)) return;
  const { farmId } = request.params as { farmId: string };

  const parsed = createFarmUserSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }

  const result = await adminService.createFarmUser(farmId, parsed.data);
  return reply.code(201).send(result);
}

export async function patchFarmUserHandler(request: FastifyRequest, reply: FastifyReply) {
  if (await guardSuper(reply, request.claims!.sub)) return;
  const { farmId, membershipId } = request.params as { farmId: string; membershipId: string };

  const parsed = patchFarmUserSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }

  return adminService.patchFarmUser(farmId, membershipId, parsed.data);
}

const patchUserStatusSchema = z.object({ isActive: z.boolean() });

/** Desactiva o reactiva una cuenta en toda la plataforma; al desactivar se cierran todas sus sesiones. */
export async function patchUserStatusHandler(request: FastifyRequest, reply: FastifyReply) {
  if (await guardSuper(reply, request.claims!.sub)) return;
  const { userId } = request.params as { userId: string };
  const body = patchUserStatusSchema.parse(request.body);
  if (userId === request.claims!.sub) return reply.code(400).send({ error: "No puedes desactivar tu propia cuenta", code: "SELF_DISABLE" });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) return reply.code(404).send({ error: "Usuario no encontrado", code: "USER_NOT_FOUND" });
  await prisma.user.update({ where: { id: userId }, data: { isActive: body.isActive } });
  if (!body.isActive) await revokeUserSessions(userId);
  forgetSession(userId);
  invalidateAccess();
  return { id: userId, isActive: body.isActive };
}

/** Cierra todas las sesiones de un usuario (p. ej. teléfono perdido). */
export async function revokeUserSessionsHandler(request: FastifyRequest, reply: FastifyReply) {
  if (await guardSuper(reply, request.claims!.sub)) return;
  const { userId } = request.params as { userId: string };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) return reply.code(404).send({ error: "Usuario no encontrado", code: "USER_NOT_FOUND" });
  await revokeUserSessions(userId);
  return reply.code(204).send();
}
