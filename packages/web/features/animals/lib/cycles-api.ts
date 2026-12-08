import { apiFetch, readJson as json } from "@/lib/api";

export type CycleStatus = "OPEN" | "GESTATING" | "LACTATING" | "WEANED" | "FAILED";
export type ServiceType = "NATURAL" | "AI";
export type ReproLossType = "RETURN_TO_HEAT" | "ABORTION" | "NOT_PREGNANT" | "MOTHER_DEATH" | "OTHER";

export const LOSS_TYPE_LABELS: Record<ReproLossType, string> = {
  RETURN_TO_HEAT: "Repetición de celo",
  ABORTION: "Aborto",
  NOT_PREGNANT: "No quedó preñada",
  MOTHER_DEATH: "Muerte de la madre",
  OTHER: "Otra causa",
};

type FosterRef = { id: string; count: number; transferredAt: string };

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
  serviceGroup?: { id: string; code: string } | null;
  failureType?: ReproLossType | null;
  failureDate?: string | null;
  fosterOut?: (FosterRef & { toCycle: { cycleNumber: number; mother: { id: string; earTag: string } } })[];
  fosterIn?: (FosterRef & { fromCycle: { cycleNumber: number; mother: { id: string; earTag: string } } })[];
  expectedFarrowDate: string | null;
  actualFarrowDate: string | null;
  bornAlive: number | null;
  bornDead: number | null;
  avgBirthWeightKg: number | null;
  bornMummified: number | null;
  fosteredIn: number | null;
  fosteredOut: number | null;
  preWeaningDeaths: number | null;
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
    bornMummified?: number | null;
    fosteredIn?: number | null;
    fosteredOut?: number | null;
    preWeaningDeaths?: number | null;
    penId?: string | null;
    failureType?: ReproLossType | null;
    failureDate?: string | null;
    weaningDate?: string | null;
    weanedCount?: number | null;
    avgWeaningWeightKg?: number | null;
    notes?: string | null;
  },
): Promise<ReproductiveCycle> {
  return json(await apiFetch(cyclesPath(farmId, animalId, `/${cycleId}`), { method: "PATCH", json: body }));
}

export async function fosterPiglets(
  farmId: string,
  animalId: string,
  cycleId: string,
  body: { toAnimalId: string; count: number; notes?: string },
): Promise<void> {
  await json(await apiFetch(cyclesPath(farmId, animalId, `/${cycleId}/foster`), { method: "POST", json: body }));
}

export type CycleCost = {
  foodKg: number;
  foodCostBob: number;
  medicineCostBob: number;
  totalCostBob: number;
  weanedCount: number | null;
  costPerWeanedBob: number | null;
  costPerKgWeanedBob: number | null;
  missingUnitCosts: boolean;
};

export async function getCycleCost(farmId: string, animalId: string, cycleId: string): Promise<CycleCost> {
  return json(await apiFetch(cyclesPath(farmId, animalId, `/${cycleId}/cost`)));
}
