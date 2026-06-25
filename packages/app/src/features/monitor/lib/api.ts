import { getApiUrl } from '@/common/lib/api-url';
import { notifySessionExpired } from '@/features/auth/lib/session-events';
import type {
  AlertRow,
  AnimalRow,
  AnimalStatus,
  AnimalWeightRecord,
  BajaReason,
  BarnDetail,
  BarnSummary,
  BatchRow,
  BatchWeightRecord,
  BatchWeightTier,
  BoarRow,
  CycleStatus,
  EnvironmentSummary,
  FoodBag,
  FoodConsumptionRecord,
  FullAnimalRow,
  FullBatchRow,
  MedicineItem,
  PendingWeaning,
  ReproductiveCycle,
  ServiceType,
} from '../types';

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiUrl()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!res.ok) {
    if (res.status === 401) notifySessionExpired();
    const j = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(j.error ?? `HTTP ${res.status}`);
  }
  if (res.status === 204 || res.headers.get('content-length') === '0') return undefined as T;
  return res.json() as Promise<T>;
}

function get<T>(token: string, path: string): Promise<T> {
  return request<T>(token, path);
}

function post<T>(token: string, path: string, body: unknown): Promise<T> {
  return request<T>(token, path, { method: 'POST', body: JSON.stringify(body) });
}

function patch<T>(token: string, path: string, body: unknown): Promise<T> {
  return request<T>(token, path, { method: 'PATCH', body: JSON.stringify(body) });
}

export async function listEnvironments(token: string, farmId: string): Promise<EnvironmentSummary[]> {
  return get(token, `/farms/${farmId}/environments`);
}

export async function listBarns(token: string, farmId: string, environmentId: string): Promise<BarnSummary[]> {
  return get(token, `/farms/${farmId}/barns?environmentId=${encodeURIComponent(environmentId)}`);
}

export async function getBarnDetail(token: string, farmId: string, barnId: string): Promise<BarnDetail> {
  return get(token, `/farms/${farmId}/barns/${barnId}`);
}

export async function listMothers(token: string, farmId: string): Promise<AnimalRow[]> {
  return get(token, `/farms/${farmId}/animals?type=MOTHER`);
}

export async function searchMothers(token: string, farmId: string, search: string): Promise<AnimalRow[]> {
  return get(token, `/farms/${farmId}/animals?type=MOTHER&search=${encodeURIComponent(search)}`);
}

export async function searchBatches(token: string, farmId: string, search: string): Promise<BatchRow[]> {
  return get(token, `/farms/${farmId}/batches?search=${encodeURIComponent(search)}`);
}

export async function listActiveBatches(
  token: string,
  farmId: string,
  environmentId: string,
): Promise<BatchRow[]> {
  return get(
    token,
    `/farms/${farmId}/batches?status=ACTIVE&environmentId=${encodeURIComponent(environmentId)}`,
  );
}

export async function getAnimalDetail(
  token: string,
  farmId: string,
  animalId: string,
): Promise<FullAnimalRow> {
  return get(token, `/farms/${farmId}/animals/${animalId}`);
}

export async function getAnimalWeights(
  token: string,
  farmId: string,
  animalId: string,
): Promise<AnimalWeightRecord[]> {
  return get(token, `/farms/${farmId}/animals/${animalId}/weights`);
}

export async function getFullBatch(
  token: string,
  farmId: string,
  batchId: string,
): Promise<FullBatchRow> {
  return get(token, `/farms/${farmId}/batches/${batchId}`);
}

export async function getBatchWeights(
  token: string,
  farmId: string,
  batchId: string,
): Promise<BatchWeightRecord[]> {
  return get(token, `/farms/${farmId}/batches/${batchId}/weights`);
}

// ── Madre: mutaciones ─────────────────────────────────────────────────────────

export async function addAnimalWeight(
  token: string,
  farmId: string,
  animalId: string,
  payload: { weight: number; notes?: string; recordedAt?: string },
): Promise<void> {
  return post(token, `/farms/${farmId}/animals/${animalId}/weights`, payload);
}

export async function transitionAnimalStatus(
  token: string,
  farmId: string,
  animalId: string,
  payload: { status: BajaReason; notes?: string },
): Promise<void> {
  return post(token, `/farms/${farmId}/animals/${animalId}/status`, payload);
}

export async function moveAnimal(
  token: string,
  farmId: string,
  animalId: string,
  payload: { penId: string | null; notes?: string },
): Promise<void> {
  return post(token, `/farms/${farmId}/animals/${animalId}/move`, payload);
}

export async function listMedicineInventory(
  token: string,
  farmId: string,
): Promise<MedicineItem[]> {
  return get(token, `/farms/${farmId}/inventory?category=MEDICINE`);
}

export async function applyTreatment(
  token: string,
  farmId: string,
  inventoryItemId: string,
  payload: {
    type: 'ANIMAL_TREATMENT';
    quantity: number;
    animalId: string;
    diagnosis?: string;
    notes?: string;
    recordedAt?: string;
  },
): Promise<void> {
  return post(token, `/farms/${farmId}/inventory/${inventoryItemId}/movements`, payload);
}

// ── Ciclo reproductivo ────────────────────────────────────────────────────────

export async function getActiveCycle(
  token: string,
  farmId: string,
  animalId: string,
): Promise<ReproductiveCycle | null> {
  try {
    return await get<ReproductiveCycle>(token, `/farms/${farmId}/animals/${animalId}/cycles/active`);
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('HTTP 404')) return null;
    throw e;
  }
}

export async function createCycle(
  token: string,
  farmId: string,
  animalId: string,
  payload: { notes?: string },
): Promise<ReproductiveCycle> {
  return post(token, `/farms/${farmId}/animals/${animalId}/cycles`, payload);
}

export async function patchCycle(
  token: string,
  farmId: string,
  animalId: string,
  cycleId: string,
  payload: Partial<{
    status: CycleStatus;
    serviceDate: string | null;
    serviceType: ServiceType | null;
    boarAnimalId: string | null;
    actualFarrowDate: string | null;
    bornAlive: number | null;
    bornDead: number | null;
    avgBirthWeightKg: number | null;
    weaningDate: string | null;
    weanedCount: number | null;
    avgWeaningWeightKg: number | null;
    notes: string | null;
  }>,
): Promise<ReproductiveCycle> {
  return patch(token, `/farms/${farmId}/animals/${animalId}/cycles/${cycleId}`, payload);
}

// ── Alimento ─────────────────────────────────────────────────────────────────

export async function listFoodBags(token: string, farmId: string): Promise<FoodBag[]> {
  return get(token, `/farms/${farmId}/food/bags`);
}

export async function recordFoodConsumption(
  token: string,
  farmId: string,
  bagId: string,
  payload: { quantityKg: number; penId?: string; batchId?: string; notes?: string; recordedAt?: string },
): Promise<void> {
  return post(token, `/farms/${farmId}/food/bags/${bagId}/consumptions`, payload);
}

export async function listPenFoodToday(
  token: string,
  farmId: string,
  penId: string,
  date: string,
): Promise<FoodConsumptionRecord[]> {
  return get(token, `/farms/${farmId}/food/consumptions?penId=${encodeURIComponent(penId)}&date=${encodeURIComponent(date)}`);
}

// ── Lote: mutaciones ─────────────────────────────────────────────────────────

export async function addBatchWeight(
  token: string,
  farmId: string,
  batchId: string,
  payload: { avgWeightKg: number; quantity?: number; notes?: string; recordedAt?: string },
): Promise<void> {
  return post(token, `/farms/${farmId}/batches/${batchId}/weights`, payload);
}

export async function recordBatchMortality(
  token: string,
  farmId: string,
  batchId: string,
  payload: { count: number; notes?: string; recordedAt?: string },
): Promise<void> {
  return post(token, `/farms/${farmId}/batches/${batchId}/events`, { type: 'MORTALITY', ...payload });
}

export async function patchBatch(
  token: string,
  farmId: string,
  batchId: string,
  payload: Partial<{
    status: string;
    penId: string | null;
    environmentId: string | null;
    notes: string | null;
  }>,
): Promise<void> {
  return patch(token, `/farms/${farmId}/batches/${batchId}`, payload);
}

export async function applyBatchTreatment(
  token: string,
  farmId: string,
  inventoryItemId: string,
  payload: {
    quantity: number;
    batchId: string;
    diagnosis?: string;
    notes?: string;
    recordedAt?: string;
  },
): Promise<void> {
  return post(token, `/farms/${farmId}/inventory/${inventoryItemId}/movements`, {
    type: 'BATCH_TREATMENT',
    ...payload,
  });
}

export async function listPendingWeanings(token: string, farmId: string): Promise<PendingWeaning[]> {
  return get(token, `/farms/${farmId}/batches/pending-weanings`);
}

export async function listBoars(token: string, farmId: string): Promise<BoarRow[]> {
  return get(token, `/farms/${farmId}/animals?type=BOAR`);
}

export async function listCycles(
  token: string,
  farmId: string,
  animalId: string,
): Promise<ReproductiveCycle[]> {
  return get(token, `/farms/${farmId}/animals/${animalId}/cycles`);
}

export async function createAnimal(
  token: string,
  farmId: string,
  payload: {
    earTag: string;
    type: 'MOTHER' | 'BOAR';
    breed?: string;
    birthDate?: string;
    weight?: number;
    notes?: string;
  },
): Promise<FullAnimalRow> {
  return post(token, `/farms/${farmId}/animals`, payload);
}

export async function transferBatch(
  token: string,
  farmId: string,
  batchId: string,
  payload: {
    environmentId: string;
    penId?: string;
    notes?: string;
  },
): Promise<void> {
  return post(token, `/farms/${farmId}/batches/${batchId}/transfer`, payload);
}

export async function listAlerts(
  token: string,
  farmId: string,
  isRead?: boolean,
): Promise<AlertRow[]> {
  const q = isRead !== undefined ? `?isRead=${isRead}` : '';
  return get(token, `/farms/${farmId}/alerts${q}`);
}

export async function markAlertRead(
  token: string,
  farmId: string,
  alertId: string,
): Promise<void> {
  return patch(token, `/farms/${farmId}/alerts/${alertId}/read`, {});
}

// ── Lote de destete ───────────────────────────────────────────────────────────

export async function createWeaningBatch(
  token: string,
  farmId: string,
  payload: {
    code: string;
    environmentId: string;
    penId?: string;
    quantity: number;
    avgWeightKg?: number;
    weightTier: BatchWeightTier;
    weaningDate?: string;
    cycleId?: string;
    motherAnimalId?: string;
    notes?: string;
  },
): Promise<void> {
  return post(token, `/farms/${farmId}/batches/weaning`, payload);
}
