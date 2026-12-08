import { prisma } from "@greeet/database";
import { getMotherProductivity, type MotherProductivityReport } from "./mother-productivity.service.js";

type Kpis = MotherProductivityReport["farm"];

const KEYS = [
  "avgBornAlive",
  "avgWeaned",
  "preWeaningMortalityPct",
  "avgNonProductiveDays",
  "weanedPerMotherPerYear",
] as const satisfies readonly (keyof Kpis)[];

type KpiKey = (typeof KEYS)[number];

/** Con menos granjas comparables no se publica el promedio: evitaría el anonimato. */
const MIN_NETWORK_FARMS = 3;
/** Una granja entra al comparativo solo si tiene partos suficientes para que el dato signifique algo. */
const MIN_FARROWINGS = 5;
/** Menor es mejor en estas métricas. */
const LOWER_IS_BETTER: ReadonlySet<KpiKey> = new Set(["preWeaningMortalityPct", "avgNonProductiveDays"]);

const TTL_MS = 60 * 60 * 1000;
let cache: { at: number; byFarm: Map<string, Kpis> } | null = null;

async function loadNetwork(): Promise<Map<string, Kpis>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.byFarm;
  const farms = await prisma.farm.findMany({ select: { id: true } });
  const byFarm = new Map<string, Kpis>();
  for (const f of farms) {
    const { farm } = await getMotherProductivity(f.id);
    if (farm.farrowings >= MIN_FARROWINGS) byFarm.set(f.id, farm);
  }
  cache = { at: Date.now(), byFarm };
  return byFarm;
}

export type BenchmarkMetric = {
  key: KpiKey;
  farm: number | null;
  /** Promedio de las demás granjas (null si no hay suficientes para mantener el anonimato). */
  network: number | null;
  /** Posición de la granja entre todas las comparables (1 = mejor); null si no se puede calcular. */
  rank: number | null;
  lowerIsBetter: boolean;
};

export type BenchmarkReport = {
  farmsInNetwork: number;
  comparable: boolean;
  /** Por qué no hay comparación, si aplica. */
  reason: "FARM_HAS_FEW_FARROWINGS" | "NOT_ENOUGH_FARMS" | null;
  minFarrowings: number;
  minFarms: number;
  metrics: BenchmarkMetric[];
};

export async function getBenchmark(farmId: string): Promise<BenchmarkReport> {
  const mine = (await getMotherProductivity(farmId)).farm;
  const network = await loadNetwork();
  const others = [...network.entries()].filter(([id]) => id !== farmId).map(([, k]) => k);

  const hasEnoughFarrowings = mine.farrowings >= MIN_FARROWINGS;
  const enoughFarms = others.length >= MIN_NETWORK_FARMS;
  const comparable = hasEnoughFarrowings && enoughFarms;

  const metrics: BenchmarkMetric[] = KEYS.map((key) => {
    const lowerIsBetter = LOWER_IS_BETTER.has(key);
    const mineValue = mine[key];
    let networkAvg: number | null = null;
    let rank: number | null = null;
    if (comparable) {
      const vals = others.map((k) => k[key]).filter((v): v is number => v != null);
      if (vals.length >= MIN_NETWORK_FARMS) {
        networkAvg = Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
        if (mineValue != null) {
          const better = vals.filter((v) => (lowerIsBetter ? v < mineValue : v > mineValue)).length;
          rank = better + 1;
        }
      }
    }
    return { key, farm: mineValue, network: networkAvg, rank, lowerIsBetter };
  });

  return {
    farmsInNetwork: comparable ? others.length + 1 : 0,
    comparable,
    reason: !hasEnoughFarrowings ? "FARM_HAS_FEW_FARROWINGS" : !enoughFarms ? "NOT_ENOUGH_FARMS" : null,
    minFarrowings: MIN_FARROWINGS,
    minFarms: MIN_NETWORK_FARMS,
    metrics,
  };
}
