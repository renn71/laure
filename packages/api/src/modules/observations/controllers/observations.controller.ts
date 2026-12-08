import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant, assertAdmin } from "../../../core/route-authz.js";
import { createObservationSchema } from "../schemas/observations.schema.js";
import * as observationsService from "../services/observations.service.js";
import { decodePhoto } from "../../../lib/photos.js";
import { attachPhoto } from "../../photos/index.js";

export async function listObservationsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const query = request.query as { penId?: string; animalId?: string; type?: string; date?: string };
  return observationsService.listObservations(farmId, query);
}

export async function createObservationHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const parsed = createObservationSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const { photo, ...data } = parsed.data;
  // Una foto inválida se rechaza antes de crear nada.
  if (photo) decodePhoto(photo.data);
  const obs = await observationsService.createObservation(farmId, request.claims!.sub, data);
  if (photo) await attachPhoto(farmId, request.claims!.sub, { observationId: obs.id }, photo.data);
  return reply.code(201).send(obs);
}

export async function deleteObservationHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertAdmin(reply, request.claims!, farmId))) return;
  await observationsService.deleteObservation(farmId, id);
  return reply.code(204).send();
}
