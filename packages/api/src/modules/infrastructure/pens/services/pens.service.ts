import { prisma } from "@greeet/database";
import { AppError } from "../../../../core/errors.js";
import type { z } from "zod";
import type { penPatchSchema } from "../schemas/pens.schema.js";

export async function listPens(farmId: string, barnId?: string, environmentId?: string) {
  const barnFilter = environmentId
    ? { barn: { environmentId } }
    : barnId
    ? { barnId }
    : {};
  return prisma.pen.findMany({
    where: { farmId, ...barnFilter },
    include: { barn: { select: { id: true, code: true, name: true, environmentId: true } } },
    orderBy: [{ barnId: "asc" }, { row: "asc" }, { col: "asc" }],
  });
}

export async function getPenByCode(farmId: string, code: string) {
  return prisma.pen.findFirst({
    where: { code, farmId },
    include: { barn: { include: { environment: { select: { id: true, name: true, type: true } } } } },
  });
}

export async function getPen(farmId: string, id: string) {
  return prisma.pen.findFirst({
    where: { id, farmId },
    include: { barn: { include: { environment: { select: { id: true, name: true, type: true } } } } },
  });
}

export async function patchPen(farmId: string, id: string, data: z.infer<typeof penPatchSchema>) {
  const existing = await prisma.pen.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Not found");
  return prisma.pen.update({ where: { id }, data });
}
