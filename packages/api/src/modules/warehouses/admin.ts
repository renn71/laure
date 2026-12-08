import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertSuperAdmin } from "../../core/authz.js";
import { adminSettingsSchema } from "./schemas/warehouses.schema.js";
import { getInventorySettingsWithLocks, updateInventorySettingsAsAdmin } from "./services/settings.service.js";
import { DEFAULT_INVENTORY_SETTINGS } from "./lib/settings.js";

async function guardSuper(reply: FastifyReply, userId: string): Promise<boolean> {
  try {
    await assertSuperAdmin(userId);
    return false;
  } catch {
    await reply.code(403).send({ error: "Forbidden", code: "SUPERADMIN_ONLY" });
    return true;
  }
}

/** Configuración de inventario de cualquier granja para el superadmin: `/admin/farms/:farmId/inventory-settings`. */
export const warehousesAdminModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);

  fastify.get("/farms/:farmId/inventory-settings", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    return { ...(await getInventorySettingsWithLocks(farmId)), defaults: DEFAULT_INVENTORY_SETTINGS };
  });

  fastify.put("/farms/:farmId/inventory-settings", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    const parsed = adminSettingsSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
    return updateInventorySettingsAsAdmin(farmId, parsed.data);
  });
};
