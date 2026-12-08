import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant } from "../../../core/route-authz.js";
import { getFarmAccess } from "../../../core/access.js";
import { createUserSchema, patchUserSchema } from "../schemas/farms.schema.js";
import * as farmsService from "../services/farms.service.js";
import { createMember, listMembers, patchMember } from "../../access/services/access.service.js";

// Los permisos (settings.users) los aplica el hook global de plugins/access-guard.ts.

export async function listMyFarmsHandler(request: FastifyRequest) {
  return farmsService.listMyFarms(request.claims!.sub);
}

export async function listFarmUsersHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return listMembers(farmId);
}

export async function createFarmUserHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;

  const parsed = createUserSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }

  const actor = await getFarmAccess(request.claims!.sub, farmId);
  const result = await createMember(farmId, actor, parsed.data);
  return reply.code(201).send(result);
}

export async function patchFarmUserHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, membershipId } = request.params as { farmId: string; membershipId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;

  const parsed = patchUserSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  }

  const actor = await getFarmAccess(request.claims!.sub, farmId);
  return patchMember(farmId, membershipId, actor, parsed.data);
}
