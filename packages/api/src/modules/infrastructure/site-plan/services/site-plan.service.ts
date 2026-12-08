import { prisma } from "@greeet/database";
import { AppError } from "../../../../core/errors.js";
import type { SitePlan } from "../schemas/site-plan.schema.js";

export async function getSitePlan(farmId: string) {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { sitePlan: true } });
  if (!farm) throw new AppError(404, "Not found");
  return { plan: (farm.sitePlan as SitePlan | null) ?? null };
}

export async function saveSitePlan(farmId: string, plan: SitePlan) {
  // Los elementos enlazados deben existir en esta granja: evita apuntar a datos de otra.
  const refs = plan.items.filter((i) => i.refId);
  const byKind = (kind: string) => refs.filter((i) => i.kind === kind).map((i) => i.refId as string);
  const [envs, barns, whs] = await Promise.all([
    prisma.environment.findMany({ where: { farmId, id: { in: byKind("ENVIRONMENT") } }, select: { id: true } }),
    prisma.barn.findMany({ where: { farmId, id: { in: byKind("BARN") } }, select: { id: true } }),
    prisma.warehouse.findMany({ where: { farmId, id: { in: byKind("WAREHOUSE") } }, select: { id: true } }),
  ]);
  const ok = new Set([...envs, ...barns, ...whs].map((r) => r.id));
  const bad = refs.find((i) => !ok.has(i.refId as string));
  if (bad) throw new AppError(400, `El elemento "${bad.label || bad.kind}" apunta a algo que no existe en esta granja`);

  await prisma.farm.update({ where: { id: farmId }, data: { sitePlan: plan as object } });
  return { plan };
}
