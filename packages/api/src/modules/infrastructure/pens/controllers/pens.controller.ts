import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant } from "../../../../core/route-authz.js";
import { penPatchSchema } from "../schemas/pens.schema.js";
import * as penService from "../services/pens.service.js";

export async function listPensHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const { barnId, environmentId } = request.query as { barnId?: string; environmentId?: string };
  return penService.listPens(farmId, barnId, environmentId);
}

export async function getPenByCodeHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, code } = request.params as { farmId: string; code: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const pen = await penService.getPenByCode(farmId, code);
  if (!pen) return reply.code(404).send({ error: "Pen not found" });
  return pen;
}

export async function getPenHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const pen = await penService.getPen(farmId, id);
  if (!pen) return reply.code(404).send({ error: "Not found" });
  return pen;
}

export async function patchPenHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = penPatchSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  return penService.patchPen(farmId, id, parsed.data);
}
