import { Prisma, prisma } from "@greeet/database";
import { assertPlanLimit } from "../../../../lib/plan-limits.js";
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
  await assertPlanLimit(farmId, "barns");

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

export async function patchBarn(
  farmId: string,
  id: string,
  data: { code?: string; name?: string | null; notes?: string | null; layout?: object | null },
) {
  const existing = await prisma.barn.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Not found");
  const { layout, ...rest } = data;
  return prisma.barn.update({
    where: { id },
    data: { ...rest, ...(layout !== undefined ? { layout: layout === null ? Prisma.DbNull : layout } : {}) },
  });
}

/**
 * Mueve jaulas de posición dentro de la cuadrícula del galpón. Admite intercambios: las jaulas que se mueven
 * pasan primero a filas temporales para no chocar con la restricción única (galpón, fila, columna).
 */
export async function arrangePens(farmId: string, barnId: string, moves: { penId: string; row: number; col: number }[]) {
  const barn = await prisma.barn.findFirst({ where: { id: barnId, farmId }, include: { pens: true } });
  if (!barn) throw new AppError(404, "Not found");

  const byId = new Map(barn.pens.map((p) => [p.id, p]));
  const target = new Map<string, { row: number; col: number }>();
  for (const m of moves) {
    if (!byId.has(m.penId)) throw new AppError(400, "Una jaula no pertenece a este galpón");
    if (m.row > barn.rows || m.col > barn.cols) throw new AppError(400, "Posición fuera de la cuadrícula del galpón");
    target.set(m.penId, { row: m.row, col: m.col });
  }

  // Posiciones finales sin repetir (las que no se mueven conservan la suya).
  const taken = new Set<string>();
  for (const p of barn.pens) {
    const t = target.get(p.id) ?? { row: p.row, col: p.col };
    const key = `${t.row}:${t.col}`;
    if (taken.has(key)) throw new AppError(400, `Dos jaulas quedarían en la fila ${t.row}, columna ${t.col}`);
    taken.add(key);
  }

  await prisma.$transaction(async (tx) => {
    let tmp = 0;
    for (const penId of target.keys()) {
      tmp += 1;
      await tx.pen.update({ where: { id: penId }, data: { row: -tmp, col: -tmp } });
    }
    for (const [penId, t] of target) await tx.pen.update({ where: { id: penId }, data: { row: t.row, col: t.col } });
  });

  return prisma.pen.findMany({ where: { barnId, farmId }, orderBy: [{ row: "asc" }, { col: "asc" }] });
}

export async function deleteBarn(farmId: string, id: string) {
  const existing = await prisma.barn.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Not found");
  await prisma.barn.delete({ where: { id } });
}
