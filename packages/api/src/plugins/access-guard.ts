import type { FastifyInstance, FastifyRequest } from "fastify";
import { getFarmAccess, hasAnyPermission } from "../core/access.js";
import { moduleOfPermission } from "../core/modules.js";
import { routeNeed } from "../core/route-permissions.js";
import { blockingFeature } from "../core/features.js";
import { animalTypesFor } from "../core/animal-access.js";
import { hideCosts } from "../core/hide-costs.js";
import { prisma } from "@greeet/database";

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

/** ¿La petición toca solo animales de esos tipos? (la persona tiene permiso sobre madres o sobre verracos, no ambos). */
async function touchesOnly(request: FastifyRequest, path: string, farmId: string, types: string[]): Promise<boolean> {
  if (path === "animals") {
    // La lista la recorta su handler; al crear, el tipo viene en el cuerpo.
    return request.method !== "POST" || types.includes(String((request.body as { type?: unknown } | null)?.type));
  }
  const { id, animalId } = request.params as { id?: string; animalId?: string };
  const target = animalId ?? id;
  // Importar un archivo puede traer los dos tipos.
  if (!target) return false;
  const animal = await prisma.animal.findFirst({ where: { id: target, farmId }, select: { type: true } });
  // Si no existe, el handler responde 404.
  return !animal || types.includes(animal.type);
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
    if (hasAnyPermission(access, need)) {
      const types = animalTypesFor(need, access.permissions);
      if (types === null || (await touchesOnly(request, path, farmId, types))) return;
      return reply.code(403).send({ error: "Forbidden", code: "PERMISSION_DENIED", permission: need.find((k) => !access.permissions.includes(k)) });
    }

    const moduleOff = need.every((k) => !access.modules.includes(moduleOfPermission(k)));
    return reply.code(403).send({
      error: "Forbidden",
      code: moduleOff ? "MODULE_DISABLED" : "PERMISSION_DENIED",
      permission: need[0],
    });
  });

  fastify.addHook("preSerialization", async (request, reply, payload) => {
    if (reply.statusCode >= 400) return payload;
    const path = farmRoutePath(request);
    if (path === null || !request.claims || !/^(batches|animals)(\/|$)/.test(path)) return payload;
    // Vender un reproductor devuelve el monto que la propia persona acaba de escribir.
    if (path === "animals/_/sell" || path === "animals/culls") return payload;
    const farmId = (request.params as { farmId?: string }).farmId;
    const access = farmId ? await getFarmAccess(request.claims.sub, farmId) : null;
    return hideCosts(path, access?.permissions ?? [], payload);
  });
}
