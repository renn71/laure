import type { FastifyReply } from "fastify";
import type { AccessTokenClaims } from "./jwt.js";
import { assertFarmTenant } from "./authz.js";
import { getFarmAccess, hasAnyPermission } from "./access.js";

function replyAuthz(reply: FastifyReply, e: unknown): boolean {
  const er = e as { status?: number; message?: string };
  if (er.status === 401) { void reply.code(401).send({ error: "Unauthorized" }); return true; }
  if (er.status === 403) { void reply.code(403).send({ error: "Forbidden", code: er.message }); return true; }
  return false;
}

export async function assertTenant(reply: FastifyReply, claims: AccessTokenClaims, farmId: string): Promise<boolean> {
  try { await assertFarmTenant(claims, farmId); }
  catch (e) { if (replyAuthz(reply, e)) return false; throw e; }
  return true;
}

/**
 * Nombre histórico: antes exigía FARM_ADMIN. Los permisos por rol (y los módulos activos) los aplica ahora el hook
 * global de plugins/access-guard.ts según core/route-permissions.ts; aquí solo se valida que sea miembro de la granja activa.
 */
export async function assertAdmin(reply: FastifyReply, claims: AccessTokenClaims, farmId: string): Promise<boolean> {
  return assertTenant(reply, claims, farmId);
}

/** Exige al menos uno de los permisos, para reglas que dependen del cuerpo de la petición. */
export async function assertCan(reply: FastifyReply, claims: AccessTokenClaims, farmId: string, anyOf: string[]): Promise<boolean> {
  if (!(await assertTenant(reply, claims, farmId))) return false;
  const access = await getFarmAccess(claims.sub, farmId);
  if (access && hasAnyPermission(access, anyOf)) return true;
  void reply.code(403).send({ error: "Forbidden", code: "PERMISSION_DENIED", permission: anyOf[0] });
  return false;
}
