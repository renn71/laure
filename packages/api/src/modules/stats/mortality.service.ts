import { prisma } from "@greeet/database";

export type MortalityEntry = {
  date: Date;
  /** ANIMAL: reproductor; BATCH: baja en lote; LITTER: lechones de una camada en lactancia (animal = la madre). */
  kind: "ANIMAL" | "BATCH" | "LITTER";
  heads: number;
  cause: string | null;
  notes: string | null;
  animal?: { id: string; earTag: string; type: string } | null;
  batch?: { id: string; code: string } | null;
};

/**
 * Registro único de mortalidad: muertes de reproductores (baja como muerto) y bajas en lotes.
 * Resume por causa y por mes para ver dónde se pierden animales.
 */
export async function getMortalityRegister(farmId: string, from: Date, to: Date) {
  const [animalLogs, batchLogs, litterLogs] = await Promise.all([
    prisma.animalActivityLog.findMany({
      where: { farmId, action: "STATUS_CHANGE", recordedAt: { gte: from, lte: to }, details: { path: ["to"], equals: "DEAD" } },
      select: { recordedAt: true, notes: true, details: true, animal: { select: { id: true, earTag: true, type: true } } },
      orderBy: { recordedAt: "desc" },
    }),
    prisma.batchActivityLog.findMany({
      where: { farmId, action: "QUANTITY_UPDATED", recordedAt: { gte: from, lte: to }, details: { path: ["reason"], equals: "MORTALITY" } },
      select: { recordedAt: true, notes: true, details: true, batch: { select: { id: true, code: true } } },
      orderBy: { recordedAt: "desc" },
    }),
    prisma.animalActivityLog.findMany({
      where: { farmId, action: "UPDATED", recordedAt: { gte: from, lte: to }, details: { path: ["event"], equals: "PIGLET_DEATH" } },
      select: { recordedAt: true, notes: true, details: true, animal: { select: { id: true, earTag: true, type: true } } },
      orderBy: { recordedAt: "desc" },
    }),
  ]);

  const d = (x: unknown) => (x ?? {}) as { cause?: string | null; count?: number };
  const entries: MortalityEntry[] = [
    ...animalLogs.map((l) => ({
      date: l.recordedAt, kind: "ANIMAL" as const, heads: 1, cause: d(l.details).cause ?? null, notes: l.notes, animal: l.animal,
    })),
    ...batchLogs.map((l) => ({
      date: l.recordedAt, kind: "BATCH" as const, heads: Number(d(l.details).count ?? 0), cause: d(l.details).cause ?? null, notes: l.notes, batch: l.batch,
    })),
    ...litterLogs.map((l) => ({
      date: l.recordedAt, kind: "LITTER" as const, heads: Number(d(l.details).count ?? 0), cause: d(l.details).cause ?? null, notes: l.notes, animal: l.animal,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  const byCause: Record<string, number> = {};
  const byMonth: Record<string, number> = {};
  for (const e of entries) {
    const c = e.cause ?? "UNKNOWN";
    byCause[c] = (byCause[c] ?? 0) + e.heads;
    const m = e.date.toISOString().slice(0, 7);
    byMonth[m] = (byMonth[m] ?? 0) + e.heads;
  }
  return {
    from,
    to,
    totalHeads: entries.reduce((s, e) => s + e.heads, 0),
    breedingDeaths: animalLogs.length,
    batchHeads: entries.filter((e) => e.kind === "BATCH").reduce((s, e) => s + e.heads, 0),
    litterHeads: entries.filter((e) => e.kind === "LITTER").reduce((s, e) => s + e.heads, 0),
    byCause,
    byMonth,
    entries: entries.slice(0, 500),
  };
}
