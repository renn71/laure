import { apiFetch, readJson as json } from "@/lib/api";

/** `null` = la persona no puede ver esa parte. */
export type FarmStats = {
  animals: {
    totalMothers: number;
    gestating: number;
    lactating: number;
    open: number;
    totalBoars: number;
  } | null;
  batches: {
    nursery: number;
    rearing: number;
    growing: number;
    finishing: number;
    total: number;
  } | null;
  alerts: { unread: number };
  mortality: { last30d: number } | null;
};


export async function getFarmStats(farmId: string): Promise<FarmStats> {
  return json(await apiFetch(`/farms/${farmId}/stats`));
}

export type MotherProductivityRow = {
  motherId: string;
  earTag: string;
  status: "ALIVE" | "DEAD" | "SOLD" | "DISCARDED";
  cycles: number;
  farrowings: number;
  avgBornAlive: number | null;
  avgWeaned: number | null;
  preWeaningMortalityPct: number | null;
  avgLactationDays: number | null;
  avgNonProductiveDays: number | null;
  farrowingsPerYear: number | null;
  weanedPerYear: number | null;
};

export type MotherProductivityReport = {
  targets: Record<"weanedPerMotherPerYear" | "farrowingRatePct" | "preWeaningMortalityPct" | "nonProductiveDays" | "farrowingIntervalDays", number>;
  farm: {
    mothers: number;
    farrowings: number;
    avgBornAlive: number | null;
    avgWeaned: number | null;
    preWeaningMortalityPct: number | null;
    avgNonProductiveDays: number | null;
    weanedPerMotherPerYear: number | null;
    farrowingRatePct: number | null;
    earlyWeanings: number;
    losses: Record<"RETURN_TO_HEAT" | "ABORTION" | "NOT_PREGNANT" | "MOTHER_DEATH" | "OTHER", number>;
    costPerWeanedBob: number | null;
    costPerKgWeanedBob: number | null;
    farrowingIntervalDays: number | null;
    replacementRatePct: number | null;
    exitsLast12m: number;
    entriesLast12m: number;
    activeMothers: number;
  };
  mothers: MotherProductivityRow[];
};

export async function getMotherProductivity(farmId: string): Promise<MotherProductivityReport> {
  return json(await apiFetch(`/farms/${farmId}/stats/mother-productivity`));
}

export type BoarPerformanceRow = {
  boarId: string;
  earTag: string;
  status: "ALIVE" | "DEAD" | "SOLD" | "DISCARDED";
  breed: string | null;
  line: string | null;
  services: number;
  farrowings: number;
  failedServices: number;
  farrowingRatePct: number | null;
  avgBornAlive: number | null;
  avgBornDead: number | null;
  avgWeaned: number | null;
  registeredOffspring: number;
};

export async function getBoarPerformance(farmId: string): Promise<BoarPerformanceRow[]> {
  return json(await apiFetch(`/farms/${farmId}/stats/boar-performance`));
}

export type BenchmarkKey =
  | "avgBornAlive"
  | "avgWeaned"
  | "preWeaningMortalityPct"
  | "avgNonProductiveDays"
  | "weanedPerMotherPerYear";

export type BenchmarkReport = {
  farmsInNetwork: number;
  comparable: boolean;
  reason: "FARM_HAS_FEW_FARROWINGS" | "NOT_ENOUGH_FARMS" | null;
  minFarrowings: number;
  minFarms: number;
  metrics: Array<{
    key: BenchmarkKey;
    farm: number | null;
    network: number | null;
    rank: number | null;
    lowerIsBetter: boolean;
  }>;
};

export async function getBenchmark(farmId: string): Promise<BenchmarkReport> {
  return json(await apiFetch(`/farms/${farmId}/stats/benchmark`));
}

export type MortalityRegister = {
  totalHeads: number;
  breedingDeaths: number;
  batchHeads: number;
  /** Lechones muertos en lactancia (por camada). */
  litterHeads?: number;
  byCause: Record<string, number>;
  byMonth: Record<string, number>;
  entries: {
    date: string;
    kind: "ANIMAL" | "BATCH" | "LITTER";
    heads: number;
    cause: string | null;
    notes: string | null;
    animal?: { id: string; earTag: string; type: string } | null;
    batch?: { id: string; code: string } | null;
  }[];
};

export async function getMortalityRegister(farmId: string, days = 90): Promise<MortalityRegister> {
  const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  return json(await apiFetch(`/farms/${farmId}/stats/mortality?from=${encodeURIComponent(from)}`));
}
