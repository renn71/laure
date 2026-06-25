import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant } from "../../../core/route-authz.js";
import * as alertsService from "../services/alerts.service.js";

export async function listAlertsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const { isRead } = request.query as { isRead?: string };
  const isReadBool = isRead !== undefined ? isRead === "true" : undefined;
  return alertsService.listAlerts(farmId, isReadBool);
}

export async function markAlertReadHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const result = await alertsService.markAlertRead(farmId, id);
  if (!result) return reply.code(404).send({ error: "Not found" });
  return result;
}
