import { prisma, AnimalStatus, AnimalType, CycleStatus, ReproLossType } from "@greeet/database";
import { getProductionSettings } from "../../lib/production-settings.js";
import { getCycleCost } from "../reproductive-cycles/services/cycle-cost.service.js";

const DAY_MS = 86400000;

export type MotherProductivityRow = {
  motherId: string;
  earTag: string;
  status: AnimalStatus;
  cycles: number;
  farrowings: number;
  avgBornAlive: number | null;
  avgWeaned: number | null;
  /** Mortalidad pre-destete (%) sobre lechones disponibles (nacidos vivos + adoptados − cedidos). */
  preWeaningMortalityPct: number | null;
  avgLactationDays: number | null;
  /** Días promedio entre destete y siguiente servicio. */
  avgNonProductiveDays: number | null;
  farrowingsPerYear: number | null;
  weanedPerYear: number | null;
  /** Días promedio entre partos consecutivos. */
  avgFarrowingIntervalDays: number | null;
};

export type MotherProductivityReport = {
  /** Metas de la granja para comparar contra `farm`. */
  targets: Record<string, number>;
  farm: {
    mothers: number;
    farrowings: number;
    avgBornAlive: number | null;
    avgWeaned: number | null;
    preWeaningMortalityPct: number | null;
    avgNonProductiveDays: number | null;
    weanedPerMotherPerYear: number | null;
    /** Partos / (partos + servicios que terminaron en pérdida), en %. */
    farrowingRatePct: number | null;
    /** Destetes antes de los 21 días de lactancia. */
    earlyWeanings: number;
    /** Pérdidas reproductivas por causa. */
    losses: Record<ReproLossType, number>;
    /** Costo promedio de producir un lechón destetado (últimos ciclos destetados). */
    costPerWeanedBob: number | null;
    costPerKgWeanedBob: number | null;
    /** Días promedio entre partos consecutivos (meta habitual: 145–155). */
    farrowingIntervalDays: number | null;
    /** Madres que salieron (muerte, descarte, venta) en los últimos 12 meses / madres activas, en %. */
    replacementRatePct: number | null;
    exitsLast12m: number;
    entriesLast12m: number;
    activeMothers: number;
  };
  mothers: MotherProductivityRow[];
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round = (n: number | null, d = 1) => (n == null ? null : Number(n.toFixed(d)));

export async function getMotherProductivity(farmId: string): Promise<MotherProductivityReport> {
  const mothers = await prisma.animal.findMany({
    where: { farmId, type: AnimalType.MOTHER },
    select: {
      id: true,
      earTag: true,
      status: true,
      createdAt: true,
      entryDate: true,
      exitDate: true,
      reproductiveCycles: { orderBy: { cycleNumber: "asc" } },
    },
    orderBy: { earTag: "asc" },
  });

  const now = Date.now();
  const rows: MotherProductivityRow[] = [];
  const allBorn: number[] = [];
  const allWeaned: number[] = [];
  const allIdle: number[] = [];
  let totalAvailable = 0;
  let totalWeanedForMortality = 0;
  let totalFarrowings = 0;
  let totalWeanedAll = 0;
  let totalMotherYears = 0;
  let totalFailedAfterService = 0;
  let earlyWeanings = 0;
  const allIntervals: number[] = [];
  const yearAgo = Date.now() - 365 * DAY_MS;
  let exitsLast12m = 0;
  let entriesLast12m = 0;
  let activeMothers = 0;
  const losses = Object.fromEntries(Object.values(ReproLossType).map((t) => [t, 0])) as Record<ReproLossType, number>;

  for (const m of mothers) {
    const cycles = m.reproductiveCycles;
    const farrowed = cycles.filter((c) => c.actualFarrowDate != null);
    const weanedCycles = cycles.filter((c) => c.status === CycleStatus.WEANED && c.weanedCount != null);

    const born = farrowed.map((c) => c.bornAlive).filter((n): n is number => n != null);
    const weaned = weanedCycles.map((c) => c.weanedCount as number);

    let available = 0;
    let weanedForMortality = 0;
    for (const c of weanedCycles) {
      if (c.bornAlive == null) continue;
      available += c.bornAlive + (c.fosteredIn ?? 0) - (c.fosteredOut ?? 0);
      weanedForMortality += c.weanedCount as number;
    }

    const lactation = weanedCycles
      .filter((c) => c.actualFarrowDate && c.weaningDate)
      .map((c) => (c.weaningDate!.getTime() - c.actualFarrowDate!.getTime()) / DAY_MS);

    const idle: number[] = [];
    for (let i = 0; i < cycles.length - 1; i++) {
      const prev = cycles[i];
      const wean = prev.status === CycleStatus.FAILED ? (prev.failureDate ?? prev.updatedAt) : prev.weaningDate;
      const nextService = cycles[i + 1].serviceDate;
      if (wean && nextService && nextService >= wean) idle.push((nextService.getTime() - wean.getTime()) / DAY_MS);
    }

    const farrowDates = farrowed.map((c) => c.actualFarrowDate!.getTime()).sort((a, b) => a - b);
    const intervals: number[] = [];
    for (let i = 1; i < farrowDates.length; i++) intervals.push((farrowDates[i] - farrowDates[i - 1]) / DAY_MS);
    allIntervals.push(...intervals);

    const exited = m.status === AnimalStatus.DEAD || m.status === AnimalStatus.DISCARDED || m.status === AnimalStatus.SOLD;
    if (!exited) activeMothers++;
    if (exited && m.exitDate && m.exitDate.getTime() >= yearAgo) exitsLast12m++;
    if ((m.entryDate ?? m.createdAt).getTime() >= yearAgo) entriesLast12m++;

    const firstEvent = cycles[0]?.serviceDate ?? cycles[0]?.createdAt ?? m.entryDate ?? m.createdAt;
    // Las tasas anuales de una madre que ya salió se calculan hasta su salida, no hasta hoy.
    const endAt = exited && m.exitDate ? m.exitDate.getTime() : now;
    const years = Math.max((endAt - firstEvent.getTime()) / (365 * DAY_MS), 0);
    // Menos de 6 meses de historia no da una tasa anual confiable.
    const annualizable = years >= 0.5;

    rows.push({
      motherId: m.id,
      earTag: m.earTag,
      status: m.status,
      cycles: cycles.length,
      farrowings: farrowed.length,
      avgBornAlive: round(avg(born)),
      avgWeaned: round(avg(weaned)),
      preWeaningMortalityPct: available > 0 ? round((1 - weanedForMortality / available) * 100) : null,
      avgLactationDays: round(avg(lactation)),
      avgNonProductiveDays: round(avg(idle)),
      farrowingsPerYear: annualizable ? round(farrowed.length / years, 2) : null,
      weanedPerYear: annualizable ? round(weaned.reduce((a, b) => a + b, 0) / years) : null,
      avgFarrowingIntervalDays: round(avg(intervals)),
    });

    allBorn.push(...born);
    allWeaned.push(...weaned);
    allIdle.push(...idle);
    totalAvailable += available;
    totalWeanedForMortality += weanedForMortality;
    totalFarrowings += farrowed.length;
    totalFailedAfterService += cycles.filter((c) => c.status === CycleStatus.FAILED && c.serviceDate != null && c.actualFarrowDate == null).length;
    for (const c of cycles) {
      if (c.status === CycleStatus.FAILED && c.failureType) losses[c.failureType]++;
      if (c.weaningDate && c.actualFarrowDate && (c.weaningDate.getTime() - c.actualFarrowDate.getTime()) / DAY_MS < 21) earlyWeanings++;
    }
    if (annualizable) {
      totalWeanedAll += weaned.reduce((a, b) => a + b, 0);
      totalMotherYears += years;
    }
  }

  // Costo de producir un lechón destetado, sobre los últimos ciclos destetados (acotado para no recorrer toda la historia).
  const recentWeaned = await prisma.reproductiveCycle.findMany({
    where: { farmId, status: CycleStatus.WEANED, weanedCount: { gt: 0 } },
    orderBy: { weaningDate: "desc" },
    take: 30,
    select: { id: true },
  });
  const costSamples: { perPiglet: number; perKg: number | null }[] = [];
  for (const c of recentWeaned) {
    const cost = await getCycleCost(farmId, c.id);
    if (cost.costPerWeanedBob != null && cost.totalCostBob > 0) {
      costSamples.push({ perPiglet: cost.costPerWeanedBob, perKg: cost.costPerKgWeanedBob });
    }
  }

  return {
    farm: {
      mothers: mothers.length,
      farrowings: totalFarrowings,
      avgBornAlive: round(avg(allBorn)),
      avgWeaned: round(avg(allWeaned)),
      preWeaningMortalityPct: totalAvailable > 0 ? round((1 - totalWeanedForMortality / totalAvailable) * 100) : null,
      avgNonProductiveDays: round(avg(allIdle)),
      weanedPerMotherPerYear: totalMotherYears > 0 ? round(totalWeanedAll / totalMotherYears) : null,
      farrowingRatePct: totalFarrowings + totalFailedAfterService > 0 ? round((totalFarrowings / (totalFarrowings + totalFailedAfterService)) * 100) : null,
      earlyWeanings,
      losses,
      costPerWeanedBob: costSamples.length ? round(costSamples.reduce((s, c) => s + c.perPiglet, 0) / costSamples.length, 2) : null,
      costPerKgWeanedBob: costSamples.filter((c) => c.perKg != null).length
        ? round(costSamples.filter((c) => c.perKg != null).reduce((s, c) => s + (c.perKg as number), 0) / costSamples.filter((c) => c.perKg != null).length, 2)
        : null,
      farrowingIntervalDays: round(avg(allIntervals)),
      replacementRatePct: activeMothers > 0 ? round((exitsLast12m / activeMothers) * 100) : null,
      exitsLast12m,
      entriesLast12m,
      activeMothers,
    },
    mothers: rows,
    targets: (await getProductionSettings(farmId)).targets,
  };
}
