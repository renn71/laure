import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant } from "../../../core/route-authz.js";
import { getFarmAccess, hasAnyPermission } from "../../../core/access.js";
import { visibleAlertTypes } from "../../../core/alert-access.js";
import * as alertsService from "../services/alerts.service.js";

/** Tipos de aviso que puede ver quien pregunta, según sus permisos. */
async function allowedTypes(request: FastifyRequest, farmId: string) {
  const access = await getFarmAccess(request.claims!.sub, farmId);
  return access ? visibleAlertTypes((anyOf) => hasAnyPermission(access, anyOf)) : [];
}

export async function listAlertsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const { isRead } = request.query as { isRead?: string };
  const isReadBool = isRead !== undefined ? isRead === "true" : undefined;
  return alertsService.listAlerts(farmId, await allowedTypes(request, farmId), isReadBool);
}

export async function markAlertReadHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, id } = request.params as { farmId: string; id: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const result = await alertsService.markAlertRead(farmId, id, await allowedTypes(request, farmId));
  if (!result) return reply.code(404).send({ error: "Not found" });
  return result;
}
