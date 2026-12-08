import type { FastifyInstance, FastifyRequest } from "fastify";
import { getFarmAccess, hasAnyPermission } from "../core/access.js";
import { moduleOfPermission } from "../core/modules.js";
import { routeNeed } from "../core/route-permissions.js";
import { blockingFeature } from "../core/features.js";

const FARM_PATTERN = /^\/farms\/:farmId(?:\/(.*))?$/;
const WRITE_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

/**
 * Ruta tras `/farms/:farmId/` a partir del patrón registrado (no de la URL cruda): así `%63…` u otras
 * codificaciones no pueden hacer que el guardia vea una granja distinta a la que recibe el handler.
 * Los parámetros se reemplazan por `_` porque las reglas solo miran la forma de la ruta.
 */
function farmRoutePath(request: FastifyRequest): string | null {
  const pattern = request.routeOptions?.url;
  if (!pattern) return null;
  const m = FARM_PATTERN.exec(pattern);
  if (!m) return null;
  return (m[1] ?? "").replace(/:[A-Za-z0-9_]+/g, "_");
}

/**
 * Hook global: en toda ruta `/farms/:farmId/...` valida que el usuario sea miembro activo de la granja activa,
 * que la suscripción permita escribir, que el módulo esté activo y que sus roles concedan el permiso que pide
 * la ruta (`route-permissions.ts`). Falla cerrado: cualquier duda responde 401/403.
 */
export async function registerAccessGuard(fastify: FastifyInstance): Promise<void> {
  fastify.addHook("preHandler", async (request, reply) => {
    if (request.method === "OPTIONS") return;
    const path = farmRoutePath(request);
    if (path === null) return;

    const claims = request.claims;
    if (!claims) return reply.code(401).send({ error: "Unauthorized", code: "UNAUTHORIZED" });
    if (claims.platformLevel === "superadmin") {
      return reply.code(403).send({ error: "Forbidden", code: "SUPERADMIN_NO_TENANT_ROUTE" });
    }
    const farmId = (request.params as { farmId?: string } | undefined)?.farmId;
    if (!farmId || claims.activeFarmId !== farmId) {
      return reply.code(403).send({ error: "Forbidden", code: "ACTIVE_FARM_MISMATCH" });
    }

    const access = await getFarmAccess(claims.sub, farmId);
    if (!access) return reply.code(403).send({ error: "Forbidden", code: "NOT_MEMBER" });

    if (WRITE_METHODS.has(request.method) && access.subscriptionBlocked && !path.startsWith("subscription")) {
      return reply.code(402).send({ error: "Suscripción inactiva", code: "SUBSCRIPTION_INACTIVE" });
    }

    if (WRITE_METHODS.has(request.method)) {
      const feature = blockingFeature(path, access.features);
      if (feature) {
        return reply.code(403).send({ error: `"${feature.label}" está apagado en esta granja`, code: "FEATURE_DISABLED", feature: feature.key });
      }
    }

    const need = routeNeed(request.method, path);
    if (need === "open") return;
    if (need === "admin") {
      if (access.isAdmin) return;
      return reply.code(403).send({ error: "Forbidden", code: "PERMISSION_DENIED" });
    }
    if (hasAnyPermission(access, need)) return;

    const moduleOff = need.every((k) => !access.modules.includes(moduleOfPermission(k)));
    return reply.code(403).send({
      error: "Forbidden",
      code: moduleOff ? "MODULE_DISABLED" : "PERMISSION_DENIED",
      permission: need[0],
    });
  });
}
