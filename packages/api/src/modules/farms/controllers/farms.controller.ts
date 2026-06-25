import type { FastifyRequest, FastifyReply } from "fastify";
import { assertAdmin } from "../../../core/route-authz.js";
import { createUserSchema, patchUserSchema } from "../schemas/farms.schema.js";
import * as farmsService from "../services/farms.service.js";

export async function listMyFarmsHandler(request: FastifyRequest) {
  return farmsService.listMyFarms(request.claims!.sub);
}

export async function listFarmUsersHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  return farmsService.listFarmUsers(farmId);
}

export async function createFarmUserHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;

  const parsed = createUserSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }

  const result = await farmsService.createFarmUser(farmId, parsed.data);
  return reply.code(201).send(result);
}

export async function patchFarmUserHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, membershipId } = request.params as { farmId: string; membershipId: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;

  const parsed = patchUserSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }

  return farmsService.patchFarmUser(farmId, membershipId, parsed.data);
}
