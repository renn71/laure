import { prisma, AnimalStatus, AnimalType, CycleStatus } from "@greeet/database";

export type BoarPerformanceRow = {
  boarId: string;
  earTag: string;
  status: AnimalStatus;
  breed: string | null;
  line: string | null;
  services: number;
  farrowings: number;
  failedServices: number;
  /** Partos / servicios ya resueltos (parto + fallidos), en %. */
  farrowingRatePct: number | null;
  avgBornAlive: number | null;
  avgBornDead: number | null;
  avgWeaned: number | null;
  /** Crías registradas en el sistema con este verraco como padre. */
  registeredOffspring: number;
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round = (n: number | null, d = 1) => (n == null ? null : Number(n.toFixed(d)));

export async function getBoarPerformance(farmId: string): Promise<BoarPerformanceRow[]> {
  const boars = await prisma.animal.findMany({
    where: { farmId, type: AnimalType.BOAR },
    select: {
      id: true,
      earTag: true,
      status: true,
      breed: true,
      line: true,
      _count: { select: { offspringAsSire: true } },
      boarServices: {
        where: { serviceDate: { not: null } },
        select: { status: true, actualFarrowDate: true, bornAlive: true, bornDead: true, weanedCount: true },
      },
    },
    orderBy: { earTag: "asc" },
  });

  return boars.map((b) => {
    const services = b.boarServices;
    const farrowed = services.filter((c) => c.actualFarrowDate != null);
    const failed = services.filter((c) => c.status === CycleStatus.FAILED && c.actualFarrowDate == null);
    const resolved = farrowed.length + failed.length;
    return {
      boarId: b.id,
      earTag: b.earTag,
      status: b.status,
      breed: b.breed,
      line: b.line,
      services: services.length,
      farrowings: farrowed.length,
      failedServices: failed.length,
      farrowingRatePct: resolved > 0 ? round((farrowed.length / resolved) * 100) : null,
      avgBornAlive: round(avg(farrowed.map((c) => c.bornAlive).filter((n): n is number => n != null))),
      avgBornDead: round(avg(farrowed.map((c) => c.bornDead).filter((n): n is number => n != null))),
      avgWeaned: round(avg(services.map((c) => c.weanedCount).filter((n): n is number => n != null))),
      registeredOffspring: b._count.offspringAsSire,
    };
  });
}
