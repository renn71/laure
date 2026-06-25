import type { FastifyRequest, FastifyReply } from "fastify";
import { assertSuperAdmin } from "../../../core/authz.js";
import { createFarmSchema, createFarmUserSchema, patchFarmUserSchema } from "../schemas/admin.schema.js";
import * as adminService from "../services/admin.service.js";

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
