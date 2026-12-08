import { prisma } from "@greeet/database";
import { AppError } from "../../../../core/errors.js";
import { getProductionSettings } from "../../../../lib/production-settings.js";
import type { z } from "zod";
import type { envSchema } from "../schemas/environments.schema.js";

export async function listEnvironments(farmId: string) {
  return prisma.environment.findMany({
    where: { farmId },
    include: { barns: { select: { id: true, code: true, name: true, rows: true, cols: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function createEnvironment(farmId: string, data: z.infer<typeof envSchema>) {
  const phases = ["NURSERY", "REARING", "GROWING", "FINISHING"];
  if (phases.includes(data.type) && !(await getProductionSettings(farmId)).activePhases.includes(data.type)) {
    throw new AppError(400, "Esa fase no está activada en esta granja (Configuración → parámetros productivos)", "PHASE_DISABLED");
  }
  return prisma.environment.create({ data: { farmId, ...data } });
}

export async function getEnvironment(farmId: string, id: string) {
  return prisma.environment.findFirst({
    where: { id, farmId },
    include: { barns: { include: { pens: true }, orderBy: { createdAt: "asc" } } },
  });
}

export async function patchEnvironment(farmId: string, id: string, data: Partial<z.infer<typeof envSchema>>) {
  const existing = await prisma.environment.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Not found");
  return prisma.environment.update({ where: { id }, data });
}

export async function deleteEnvironment(farmId: string, id: string) {
  const existing = await prisma.environment.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Not found");
  await prisma.environment.delete({ where: { id } });
}
