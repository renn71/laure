import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant, assertAdmin } from "../../../../core/route-authz.js";
import { barnSchema, barnArrangeSchema } from "../schemas/barns.schema.js";
import { barnLayoutSchema } from "../../site-plan/schemas/site-plan.schema.js";
import * as barnService from "../services/barns.service.js";

export async function listBarnsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const { environmentId } = request.query as { environmentId?: string };
  return barnService.listBarns(farmId, environmentId);
}

export async function createBarnHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = barnSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const result = await barnService.createBarn(farmId, parsed.data);
  return reply.code(201).send(result);
}

export async function getBarnHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const barn = await barnService.getBarn(farmId, id);
  if (!barn) return reply.code(404).send({ error: "Not found" });
  return barn;
}

export async function patchBarnHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = barnSchema
    .pick({ name: true, notes: true })
    .partial()
    .extend({ layout: barnLayoutSchema.nullable().optional() })
    .safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  return barnService.patchBarn(farmId, id, parsed.data);
}

export async function arrangeBarnHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  const parsed = barnArrangeSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  return barnService.arrangePens(farmId, id, parsed.data.moves);
}

export async function deleteBarnHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  await barnService.deleteBarn(farmId, id);
  return reply.code(204).send();
}
