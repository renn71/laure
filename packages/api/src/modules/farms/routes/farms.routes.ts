import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "@greeet/database";
import { requireAuth } from "../../../plugins/require-auth.js";
import { assertAdmin, assertTenant } from "../../../core/route-authz.js";
import {
  listMyFarmsHandler,
  listFarmUsersHandler,
  createFarmUserHandler,
  patchFarmUserHandler,
} from "../controllers/farms.controller.js";

const settingsSchema = z.object({
  /** Días hacia atrás que cualquier usuario puede registrar un evento; más antiguo solo un administrador. */
  retroactiveLimitDays: z.number().int().min(1).max(365),
});

export const farmsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/mine", { preHandler: [requireAuth] }, listMyFarmsHandler);
  fastify.get("/:farmId/users", listFarmUsersHandler);
  fastify.post("/:farmId/users", createFarmUserHandler);
  fastify.patch("/:farmId/users/:membershipId", patchFarmUserHandler);

  fastify.get("/:farmId/settings", { preHandler: [requireAuth] }, async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { retroactiveLimitDays: true } });
    return { retroactiveLimitDays: farm?.retroactiveLimitDays ?? 30 };
  });

  fastify.patch("/:farmId/settings", { preHandler: [requireAuth] }, async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertAdmin(reply, request.claims!, farmId))) return;
    const parsed = settingsSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
    const farm = await prisma.farm.update({
      where: { id: farmId },
      data: { retroactiveLimitDays: parsed.data.retroactiveLimitDays },
      select: { retroactiveLimitDays: true },
    });
    return farm;
  });
};
