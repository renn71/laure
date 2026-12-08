import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { z } from "zod";
import { prisma } from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant } from "../../core/route-authz.js";
import { toCsv } from "../../lib/csv.js";
import { BOLIVIA_DEPARTMENTS, farmCategory } from "../../lib/senasag.js";
import { mergeProductionSettings, productionSettingsSchema, PRODUCTION_DEFAULTS } from "../../lib/production-settings.js";
import { getHerdReport, getSanitaryBook, getServiceRegister } from "./reports.service.js";

const text = (max: number) => z.string().trim().max(max).transform((v) => v || null).nullable();

const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    city: z.string().trim().max(120),
    department: z.enum(BOLIVIA_DEPARTMENTS).nullable(),
    address: text(200),
    latitude: z.number().min(-23).max(-9).nullable(),
    longitude: z.number().min(-70).max(-57).nullable(),
    senasagCode: text(60),
    senasagExpiresAt: z.string().datetime({ offset: true }).nullable(),
    nit: text(30),
    ownerName: text(120),
    vetName: text(120),
    vetAccreditation: text(60),
  })
  .partial();

const PROFILE_SELECT = {
  name: true, city: true, department: true, address: true, latitude: true, longitude: true,
  senasagCode: true, senasagExpiresAt: true, nit: true, ownerName: true, vetName: true, vetAccreditation: true,
} as const;

async function profileDto(farmId: string) {
  const [farm, sows] = await Promise.all([
    prisma.farm.findUniqueOrThrow({ where: { id: farmId }, select: PROFILE_SELECT }),
    prisma.animal.count({ where: { farmId, type: "MOTHER", status: "ALIVE" } }),
  ]);
  return { ...farm, sows, category: farmCategory(sows), departments: BOLIVIA_DEPARTMENTS };
}

const monthQuery = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) });

function rangeQuery(query: unknown) {
  const q = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }).parse(query ?? {});
  const to = q.to ?? new Date();
  return { from: q.from ?? new Date(to.getTime() - 365 * 86_400_000), to };
}

function sendCsv(reply: FastifyReply, name: string, rows: Record<string, unknown>[]) {
  return reply
    .header("Content-Type", "text/csv; charset=utf-8")
    .header("Content-Disposition", `attachment; filename="${name}.csv"`)
    .send(toCsv(rows));
}

export const senasagModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);

  fastify.get("/:farmId/profile", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    return profileDto(farmId);
  });

  fastify.patch("/:farmId/profile", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const data = profileSchema.parse(request.body);
    await prisma.farm.update({
      where: { id: farmId },
      data: {
        ...data,
        senasagExpiresAt: data.senasagExpiresAt === undefined ? undefined : data.senasagExpiresAt && new Date(data.senasagExpiresAt),
      },
    });
    return profileDto(farmId);
  });

  fastify.get("/:farmId/production-settings", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { productionSettings: true } });
    return { settings: mergeProductionSettings(farm?.productionSettings), defaults: PRODUCTION_DEFAULTS };
  });

  /** Recibe el juego completo de parámetros; se guarda solo lo que difiere del estándar. */
  fastify.patch("/:farmId/production-settings", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const merged = mergeProductionSettings(productionSettingsSchema.parse(request.body));
    const diff: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(merged)) {
      const def = PRODUCTION_DEFAULTS[key as keyof typeof PRODUCTION_DEFAULTS];
      if (typeof value === "object") {
        const changed = Object.entries(value).filter(([k, v]) => v !== (def as Record<string, number>)[k]);
        if (changed.length) diff[key] = Object.fromEntries(changed);
      } else if (value !== def) diff[key] = value;
    }
    await prisma.farm.update({ where: { id: farmId }, data: { productionSettings: diff as object } });
    return { settings: merged, defaults: PRODUCTION_DEFAULTS };
  });

  fastify.get("/:farmId/senasag/herd-report", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    return getHerdReport(farmId, monthQuery.parse(request.query).month);
  });

  fastify.get("/:farmId/senasag/herd-report.csv", async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const r = await getHerdReport(farmId, monthQuery.parse(request.query).month);
    return sendCsv(reply, `altas_bajas_${r.month}`, [{
      codigo_senasag: r.farm.senasagCode ?? "", granja: r.farm.name, titular: r.farm.ownerName ?? "", mes: r.month,
      existencia_inicial: r.opening, nacimientos: r.births, compras: r.purchases, otras_altas: r.registrations,
      muertes: r.deaths, ventas: r.sales, otras_bajas: r.culls, existencia_final: r.closing,
    }]);
  });

  for (const [path, name, load] of [
    ["sanitary-book", "libro_sanitario", getSanitaryBook],
    ["service-register", "registro_servicios", getServiceRegister],
  ] as const) {
    fastify.get(`/:farmId/senasag/${path}`, async (request, reply) => {
      const { farmId } = request.params as { farmId: string };
      if (!(await assertTenant(reply, request.claims!, farmId))) return;
      const { from, to } = rangeQuery(request.query);
      return load(farmId, from, to);
    });
    fastify.get(`/:farmId/senasag/${path}.csv`, async (request, reply) => {
      const { farmId } = request.params as { farmId: string };
      if (!(await assertTenant(reply, request.claims!, farmId))) return;
      const { from, to } = rangeQuery(request.query);
      return sendCsv(reply, name, await load(farmId, from, to));
    });
  }
};
