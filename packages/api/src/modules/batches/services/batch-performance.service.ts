import { prisma } from "@greeet/database";
import { batchLifetimeCost, type CostParts } from "../../sales/services/sales-cost.service.js";

const r2 = (n: number) => Math.round(n * 100) / 100;
const DAY = 24 * 60 * 60 * 1000;

/**
 * Indicadores productivos del lote: días, mortalidad, ganancia diaria (GDP),
 * conversión alimenticia (kg alimento / kg ganados) y costo por kg producido.
 * El alimento del lote padre (antes de una transferencia/división) no entra en la conversión,
 * porque el peso de entrada de este lote ya lo incluye.
 */
export async function getBatchPerformance(farmId: string, batchId: string) {
  const batch = await prisma.animalBatch.findFirst({
    where: { id: batchId, farmId },
    select: {
      id: true, code: true, status: true, entryDate: true, closedAt: true,
      initialQuantity: true, currentQuantity: true,
      avgEntryWeightKg: true, avgCurrentWeightKg: true, inheritedCost: true,
    },
  });
  if (!batch) return null;

  const [deathLogs, sold, cost, children] = await Promise.all([
    prisma.batchActivityLog.findMany({
      where: { batchId, action: "QUANTITY_UPDATED", details: { path: ["reason"], equals: "MORTALITY" } },
      select: { details: true },
    }),
    prisma.saleExecutionLine.aggregate({ where: { batchId }, _sum: { headCount: true, grossWeightKg: true } }),
    batchLifetimeCost(farmId, batchId),
    // Cabezas que salieron por división o transferencia, con el peso que tenían al salir.
    prisma.animalBatch.findMany({
      where: { sourceBatchId: batchId },
      select: { initialQuantity: true, avgEntryWeightKg: true },
    }),
  ]);
  const movedHeads = children.reduce((s, c) => s + c.initialQuantity, 0);
  const movedKg = children.reduce((s, c) => s + c.initialQuantity * (c.avgEntryWeightKg ?? batch.avgCurrentWeightKg ?? 0), 0);

  const deaths = deathLogs.reduce((s, l) => s + Number((l.details as { count?: number } | null)?.count ?? 0), 0);
  const end = batch.closedAt ?? new Date();
  const days = Math.max(1, Math.round((end.getTime() - batch.entryDate.getTime()) / DAY));

  const soldHeads = sold._sum.headCount ?? 0;
  // Cabezas sin evento que explique su salida (datos antiguos editados a mano): no entran al cálculo de kg.
  const unaccounted = Math.max(0, batch.initialQuantity - batch.currentQuantity - soldHeads - movedHeads - deaths);
  const entryKg = batch.avgEntryWeightKg != null ? batch.avgEntryWeightKg * (batch.initialQuantity - unaccounted) : null;
  const soldKg = sold._sum.grossWeightKg ?? 0;
  const liveKg = batch.avgCurrentWeightKg != null ? batch.avgCurrentWeightKg * batch.currentQuantity : 0;
  const gainKg = entryKg != null ? soldKg + liveKg + movedKg - entryKg : null;

  const inherited = (batch.inheritedCost as Partial<CostParts> | null) ?? {};
  const ownFeedKg = Math.max(0, cost.parts.foodKg - (inherited.foodKg ?? 0));

  const adg =
    batch.avgEntryWeightKg != null && batch.avgCurrentWeightKg != null
      ? (batch.avgCurrentWeightKg - batch.avgEntryWeightKg) / days
      : null;

  return {
    batchId: batch.id,
    code: batch.code,
    status: batch.status,
    days,
    initialQuantity: batch.initialQuantity,
    currentQuantity: batch.currentQuantity,
    soldHeads,
    movedHeads,
    unaccountedHeads: unaccounted,
    deaths,
    mortalityPct: batch.initialQuantity > 0 ? r2((deaths / batch.initialQuantity) * 100) : null,
    avgEntryWeightKg: batch.avgEntryWeightKg,
    avgCurrentWeightKg: batch.avgCurrentWeightKg,
    /** Ganancia diaria promedio por cabeza, en gramos. */
    adgGrams: adg != null ? Math.round(adg * 1000) : null,
    feedKg: r2(ownFeedKg),
    kgProduced: gainKg != null ? r2(gainKg) : null,
    feedConversion: gainKg != null && gainKg > 0 && ownFeedKg > 0 ? r2(ownFeedKg / gainKg) : null,
    totalCostBob: r2(cost.totalCostBob),
    costPerKgProducedBob: gainKg != null && gainKg > 0 ? r2(cost.totalCostBob / gainKg) : null,
    costIncomplete: cost.missing,
  };
}
