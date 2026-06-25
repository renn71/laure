import { prisma } from "@greeet/database";
import { AppError } from "../../../../core/errors.js";
import { penCode } from "../utils/barns.utils.js";
import type { z } from "zod";
import type { barnSchema } from "../schemas/barns.schema.js";

export async function listBarns(farmId: string, environmentId?: string) {
  return prisma.barn.findMany({
    where: { farmId, ...(environmentId ? { environmentId } : {}) },
    include: {
      environment: { select: { id: true, code: true, name: true, type: true } },
      _count: { select: { pens: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function createBarn(farmId: string, data: z.infer<typeof barnSchema>) {
  const env = await prisma.environment.findFirst({ where: { id: data.environmentId, farmId } });
  if (!env) throw new AppError(400, "Environment not found in this farm");

  const barn = await prisma.$transaction(async (tx) => {
    const b = await tx.barn.create({ data: { farmId, ...data } });
    const pens = [];
    for (let r = 1; r <= b.rows; r++) {
      for (let c = 1; c <= b.cols; c++) {
        pens.push({ farmId, barnId: b.id, code: penCode(b.id, r, c), row: r, col: c });
      }
    }
    await tx.pen.createMany({ data: pens });
    return b;
  });

  return prisma.barn.findUnique({
    where: { id: barn.id },
    include: { pens: { orderBy: [{ row: "asc" }, { col: "asc" }] } },
  });
}

export async function getBarn(farmId: string, id: string) {
  return prisma.barn.findFirst({
    where: { id, farmId },
    include: {
      environment: { select: { id: true, code: true, name: true, type: true } },
      pens: { orderBy: [{ row: "asc" }, { col: "asc" }] },
    },
  });
}

export async function patchBarn(farmId: string, id: string, data: { code?: string; name?: string | null; notes?: string | null }) {
  const existing = await prisma.barn.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Not found");
  return prisma.barn.update({ where: { id }, data });
}

export async function deleteBarn(farmId: string, id: string) {
  const existing = await prisma.barn.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Not found");
  await prisma.barn.delete({ where: { id } });
}
