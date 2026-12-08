import { prisma, BatchStatus } from "@greeet/database";
import { getProductionSettings } from "../../../lib/production-settings.js";

/** Alimento que debería comer cada lote activo según su sección, frente a lo registrado los últimos 7 días. */
export async function getRationReport(farmId: string) {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const [{ rationKgPerDay }, batches, used] = await Promise.all([
    getProductionSettings(farmId),
    prisma.animalBatch.findMany({
      where: { farmId, status: BatchStatus.ACTIVE, currentQuantity: { gt: 0 } },
      select: { id: true, code: true, currentQuantity: true, entryDate: true, environment: { select: { type: true, name: true } } },
      orderBy: { code: "asc" },
    }),
    prisma.foodConsumption.groupBy({ by: ["batchId"], where: { farmId, batchId: { not: null }, recordedAt: { gte: since } }, _sum: { quantityKg: true } }),
  ]);
  const usedBy = new Map(used.map((u) => [u.batchId, u._sum.quantityKg ?? 0]));
  const ration = rationKgPerDay as Record<string, number>;

  return batches
    .filter((b) => (ration[b.environment.type] ?? 0) > 0)
    .map((b) => {
      const perHead = ration[b.environment.type]!;
      // Un lote recién llegado se promedia sobre los días que lleva, no sobre 7.
      const days = Math.min(7, Math.max(1, Math.ceil((Date.now() - b.entryDate.getTime()) / 86_400_000)));
      const actualKg = (usedBy.get(b.id) ?? 0) / days;
      const expectedKg = perHead * b.currentQuantity;
      return {
        batchId: b.id,
        code: b.code,
        section: b.environment.name,
        heads: b.currentQuantity,
        expectedKgDay: Math.round(expectedKg * 10) / 10,
        actualKgDay: Math.round(actualKg * 10) / 10,
        /** null = no se registró alimento al lote. */
        deviationPct: actualKg > 0 ? Math.round((actualKg / expectedKg - 1) * 100) : null,
      };
    });
}
