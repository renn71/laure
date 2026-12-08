import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertSuperAdmin } from "../../core/authz.js";
import { assertTenant } from "../../core/route-authz.js";
import { getFarmAccess } from "../../core/access.js";
import { MODULE_KEYS } from "../../core/modules.js";
import {
  catalogDto,
  createRole,
  deleteRole,
  getFarmModules,
  listRoles,
  setFarmModules,
  updateRole,
  type Actor,
} from "./services/access.service.js";

const roleBody = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().max(240).nullish(),
  permissions: z.array(z.string()).default([]),
  isAdmin: z.boolean().optional(),
});

const modulesBody = z.object({ modules: z.array(z.enum(MODULE_KEYS as [string, ...string[]])) });

async function guardSuper(reply: FastifyReply, userId: string): Promise<boolean> {
  try {
    await assertSuperAdmin(userId);
    return false;
  } catch {
    await reply.code(403).send({ error: "Forbidden", code: "SUPERADMIN_ONLY" });
    return true;
  }
}

async function rolesPayload(farmId: string) {
  const modules = await getFarmModules(farmId);
  return { roles: await listRoles(farmId), enabledModules: modules, ...catalogDto(modules) };
}

/** Roles de la propia granja: `/farms/:farmId/roles` (permiso settings.users, lo aplica el hook global). */
export const farmAccessModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);

  async function actorFor(req: FastifyRequest, reply: FastifyReply, farmId: string): Promise<{ actor: Actor } | null> {
    if (!(await assertTenant(reply, req.claims!, farmId))) return null;
    return { actor: await getFarmAccess(req.claims!.sub, farmId) };
  }

  fastify.get("/:farmId/roles", async (req, reply) => {
    const { farmId } = req.params as { farmId: string };
    if (!(await actorFor(req, reply, farmId))) return;
    return rolesPayload(farmId);
  });

  fastify.post("/:farmId/roles", async (req, reply) => {
    const { farmId } = req.params as { farmId: string };
    const ctx = await actorFor(req, reply, farmId);
    if (!ctx) return;
    return reply.code(201).send(await createRole(farmId, ctx.actor, roleBody.parse(req.body)));
  });

  fastify.patch("/:farmId/roles/:roleId", async (req, reply) => {
    const { farmId, roleId } = req.params as { farmId: string; roleId: string };
    const ctx = await actorFor(req, reply, farmId);
    if (!ctx) return;
    return updateRole(farmId, roleId, ctx.actor, roleBody.partial().parse(req.body));
  });

  fastify.delete("/:farmId/roles/:roleId", async (req, reply) => {
    const { farmId, roleId } = req.params as { farmId: string; roleId: string };
    const ctx = await actorFor(req, reply, farmId);
    if (!ctx) return;
    await deleteRole(farmId, roleId, ctx.actor);
    return reply.code(204).send();
  });
};

/** Catálogo, módulos y roles de cualquier granja para el superadmin: `/admin/...`. */
export const adminAccessModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);

  fastify.get("/catalog", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    return catalogDto();
  });

  fastify.get("/farms/:farmId/modules", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    return { modules: await getFarmModules(farmId) };
  });

  fastify.put("/farms/:farmId/modules", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    return { modules: await setFarmModules(farmId, modulesBody.parse(req.body).modules) };
  });

  fastify.get("/farms/:farmId/roles", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    return rolesPayload(farmId);
  });

  fastify.post("/farms/:farmId/roles", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    return reply.code(201).send(await createRole(farmId, null, roleBody.parse(req.body)));
  });

  fastify.patch("/farms/:farmId/roles/:roleId", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId, roleId } = req.params as { farmId: string; roleId: string };
    return updateRole(farmId, roleId, null, roleBody.partial().parse(req.body));
  });

  fastify.delete("/farms/:farmId/roles/:roleId", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId, roleId } = req.params as { farmId: string; roleId: string };
    await deleteRole(farmId, roleId, null);
    return reply.code(204).send();
  });
};
