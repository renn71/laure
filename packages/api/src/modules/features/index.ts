import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertSuperAdmin } from "../../core/authz.js";
import { getFeaturePanel, updateFarmFeatures } from "../../core/farm-features.js";

const body = z.object({ offModules: z.array(z.string()).max(50), off: z.array(z.string()).max(100) }).strict();
type Params = { farmId: string };

/** `/farms/:farmId/features` (el permiso lo aplica el hook global). */
export const featuresModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  fastify.get("/:farmId/features", async (req) => getFeaturePanel((req.params as Params).farmId));
  fastify.patch("/:farmId/features", async (req) => updateFarmFeatures((req.params as Params).farmId, body.parse(req.body)));
};

/** Lo mismo para el superadmin, al preparar la granja de un cliente: `/admin/farms/:farmId/features`. */
export const adminFeaturesModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  fastify.addHook("preHandler", async (req, reply) => {
    try {
      await assertSuperAdmin(req.claims!.sub);
    } catch {
      return reply.code(403).send({ error: "Forbidden", code: "SUPERADMIN_ONLY" });
    }
  });
  fastify.get("/farms/:farmId/features", async (req) => getFeaturePanel((req.params as Params).farmId));
  fastify.patch("/farms/:farmId/features", async (req) => updateFarmFeatures((req.params as Params).farmId, body.parse(req.body)));
};
