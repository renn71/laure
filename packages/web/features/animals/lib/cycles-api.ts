import { apiFetch } from "@/lib/api";

export type CycleStatus = "OPEN" | "GESTATING" | "LACTATING" | "WEANED" | "FAILED";
export type ServiceType = "NATURAL" | "AI";

export type ReproductiveCycle = {
  id: string;
  farmId: string;
  motherAnimalId: string;
  cycleNumber: number;
  status: CycleStatus;
  serviceDate: string | null;
  serviceType: ServiceType | null;
  boarAnimalId: string | null;
  boar: { id: string; earTag: string } | null;
  expectedFarrowDate: string | null;
  actualFarrowDate: string | null;
  bornAlive: number | null;
  bornDead: number | null;
  avgBirthWeightKg: number | null;
  weaningDate: string | null;
  weanedCount: number | null;
  avgWeaningWeightKg: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

function cyclesPath(farmId: string, animalId: string, path = "") {
  return `/farms/${farmId}/animals/${animalId}/cycles${path}`;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function listCycles(farmId: string, animalId: string): Promise<ReproductiveCycle[]> {
  return json(await apiFetch(cyclesPath(farmId, animalId)));
}

export async function getActiveCycle(farmId: string, animalId: string): Promise<ReproductiveCycle | null> {
  const res = await apiFetch(cyclesPath(farmId, animalId, "/active"));
  if (res.status === 404) return null;
  return json(res);
}

export async function createCycle(farmId: string, animalId: string, body: { notes?: string }): Promise<ReproductiveCycle> {
  return json(await apiFetch(cyclesPath(farmId, animalId), { method: "POST", json: body }));
}

export async function patchCycle(
  farmId: string,
  animalId: string,
  cycleId: string,
  body: {
    status?: CycleStatus;
    serviceDate?: string | null;
    serviceType?: ServiceType | null;
    boarAnimalId?: string | null;
    actualFarrowDate?: string | null;
    bornAlive?: number | null;
    bornDead?: number | null;
    avgBirthWeightKg?: number | null;
    weaningDate?: string | null;
    weanedCount?: number | null;
    avgWeaningWeightKg?: number | null;
    notes?: string | null;
  },
): Promise<ReproductiveCycle> {
  return json(await apiFetch(cyclesPath(farmId, animalId, `/${cycleId}`), { method: "PATCH", json: body }));
}
