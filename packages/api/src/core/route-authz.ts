import type { FastifyReply } from "fastify";
import type { AccessTokenClaims } from "./jwt.js";
import { assertFarmAdmin, assertFarmTenant } from "./authz.js";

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

export async function assertAdmin(reply: FastifyReply, claims: AccessTokenClaims, farmId: string): Promise<boolean> {
  try { await assertFarmTenant(claims, farmId); await assertFarmAdmin(claims.sub, farmId); }
  catch (e) { if (replyAuthz(reply, e)) return false; throw e; }
  return true;
}
