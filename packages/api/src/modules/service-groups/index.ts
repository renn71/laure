import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { prisma, CycleStatus } from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant } from "../../core/route-authz.js";
import { backfillServiceGroups } from "../reproductive-cycles/services/reproductive-cycles.service.js";

const avg = (xs: number[]) => (xs.length ? Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1)) : null);

/**
 * Grupos de servicio semanales: las madres servidas la misma semana paren y se destetan juntas,
 * lo que permite manejarlas y comparar su desempeño como grupo.
 */
async function listHandler(req: FastifyRequest<{ Params: { farmId: string } }>, reply: FastifyReply) {
  const { farmId } = req.params;
  if (!(await assertTenant(reply, req.claims!, farmId))) return;
  await backfillServiceGroups(farmId);

  const groups = await prisma.serviceGroup.findMany({
    where: { farmId },
    orderBy: { startDate: "desc" },
    take: 60,
    include: {
      cycles: {
        select: {
          id: true,
          status: true,
          serviceDate: true,
          expectedFarrowDate: true,
          actualFarrowDate: true,
          bornAlive: true,
          weanedCount: true,
          mother: { select: { id: true, earTag: true } },
        },
        orderBy: { serviceDate: "asc" },
      },
    },
  });

  return groups.map((g) => {
    const served = g.cycles.length;
    const farrowed = g.cycles.filter((c) => c.actualFarrowDate != null);
    const failed = g.cycles.filter((c) => c.status === CycleStatus.FAILED && c.actualFarrowDate == null);
    const resolved = farrowed.length + failed.length;
    const weaned = g.cycles.filter((c) => c.weanedCount != null);
    return {
      id: g.id,
      code: g.code,
      startDate: g.startDate,
      endDate: g.endDate,
      served,
      gestating: g.cycles.filter((c) => c.status === CycleStatus.GESTATING).length,
      lactating: g.cycles.filter((c) => c.status === CycleStatus.LACTATING).length,
      weaned: weaned.length,
      failed: failed.length,
      farrowingRatePct: resolved > 0 ? Number(((farrowed.length / resolved) * 100).toFixed(1)) : null,
      avgBornAlive: avg(farrowed.map((c) => c.bornAlive).filter((n): n is number => n != null)),
      avgWeaned: avg(weaned.map((c) => c.weanedCount as number)),
      expectedFarrowFrom: g.cycles.map((c) => c.expectedFarrowDate).filter((d): d is Date => d != null).sort((a, b) => a.getTime() - b.getTime())[0] ?? null,
      mothers: g.cycles.map((c) => ({ id: c.mother.id, earTag: c.mother.earTag, status: c.status })),
    };
  });
}

export const serviceGroupsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  fastify.get("/:farmId/service-groups", listHandler);
};
