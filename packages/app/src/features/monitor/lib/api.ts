import { ApiError, apiGet, apiPatch, apiPost } from '@/common/lib/api-client';
import type { SitePlan } from '@greeet/shared/site-plan';
import type { InventoryContext, AlertRow, AnimalRow, AnimalStatus, AnimalWeightRecord, BajaReason, MortalityCause, BarnDetail, BarnSummary, BatchRow, BatchWeightRecord, BatchWeightTier, BoarRow, CycleStatus, EnvironmentSummary, FarmBarn, FarmPen, FoodBag, FoodConsumptionRecord, FullAnimalRow, FullBatchRow, MedicineItem, PendingWeaning, ReproLossType, ReproductiveCycle, ServiceType, PregnancyCheckMethod } from '../types';

// Todas las llamadas del monitor pasan por el cliente común (`api-client.ts`): cola sin red,
// copia local de lecturas e Idempotency-Key.
const get = apiGet;
const post = apiPost;
const patch = apiPatch;

export async function listEnvironments(token: string, farmId: string): Promise<EnvironmentSummary[]> {
  return get(token, `/farms/${farmId}/environments`);
}

export async function listBarns(token: string, farmId: string, environmentId: string): Promise<BarnSummary[]> {
  return get(token, `/farms/${farmId}/barns?environmentId=${encodeURIComponent(environmentId)}`);
}

/** Todo lo que se dibuja en la granja 3D, de una vez. El almacén es opcional: puede faltar el permiso o el módulo. */
/** Sin permiso para verlo se dibuja sin eso; cualquier otro fallo deja la granja como estaba, no la vacía. */
const noAccess = (e: unknown): [] => {
  if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return [];
  throw e;
};

export async function getFarmMap(token: string, farmId: string) {
  const at = `/farms/${farmId}`;
  const [plan, environments, barns, pens, mothers, batches, warehouses] = await Promise.all([
    get<{ plan: SitePlan | null }>(token, `${at}/site-plan`).then((r) => r.plan),
    get<EnvironmentSummary[]>(token, `${at}/environments`),
    get<FarmBarn[]>(token, `${at}/barns`),
    get<FarmPen[]>(token, `${at}/pens`),
    get<AnimalRow[]>(token, `${at}/animals?type=MOTHER`).catch(noAccess),
    get<BatchRow[]>(token, `${at}/batches?status=ACTIVE`).catch(noAccess),
    get<{ id: string; name: string }[]>(token, `${at}/warehouses?active=true`).catch(() => []),
  ]);
  return { plan, environments, barns, pens, mothers, batches, warehouses };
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
  payload: { status: Exclude<BajaReason, 'SOLD'>; cause?: MortalityCause; notes?: string },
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

/**
 * Medicamentos con su stock. Con `warehouseId` el stock mostrado es el de ese almacén (si no, el total de la granja).
 */
export async function listMedicineInventory(
  token: string,
  farmId: string,
  warehouseId?: string | null,
): Promise<MedicineItem[]> {
  const qs = warehouseId ? `&warehouseId=${encodeURIComponent(warehouseId)}` : '';
  const rows = await get<Array<MedicineItem & { stock?: number; warehouseStock?: number }>>(token, `/farms/${farmId}/inventory?category=MEDICINE${qs}`);
  return rows.map((m) => ({ ...m, currentStock: m.warehouseStock ?? m.stock ?? m.currentStock ?? 0 }));
}

/** Configuración de inventario del usuario: de qué almacén descuenta la app y si puede elegirlo. */
export async function getInventoryContext(token: string, farmId: string): Promise<InventoryContext> {
  return get(token, `/farms/${farmId}/warehouses/context`);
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
    warehouseId?: string;
  },
): Promise<{ id?: string } | undefined> {
  return post(token, `/farms/${farmId}/inventory/${inventoryItemId}/movements`, payload);
}

/** Tratamiento en varias dosis: cada aplicación queda como tarea y descuenta al completarla. */
export async function createTreatmentPlan(
  token: string,
  farmId: string,
  payload: {
    itemId: string;
    animalId?: string;
    batchId?: string;
    dose: number;
    applications: number;
    intervalDays: number;
    startDate: string;
    diagnosis?: string;
    notes?: string;
    prescribedBy?: string;
  },
): Promise<unknown> {
  return post(token, `/farms/${farmId}/treatment-plans`, payload);
}

/** Foto de un tratamiento ya registrado (necesita señal: sin conexión no hay id del movimiento). */
export async function attachTreatmentPhoto(token: string, farmId: string, movementId: string, base64: string): Promise<void> {
  await post(token, `/farms/${farmId}/photos`, { movementId, data: base64 });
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
    bornMummified: number | null;
    fosteredIn: number | null;
    fosteredOut: number | null;
    preWeaningDeaths: number | null;
    penId: string | null;
    weaningDate: string | null;
    weanedCount: number | null;
    avgWeaningWeightKg: number | null;
    notes: string | null;
    failureType: ReproLossType | null;
    failureDate: string | null;
  }>,
): Promise<ReproductiveCycle> {
  return patch(token, `/farms/${farmId}/animals/${animalId}/cycles/${cycleId}`, payload);
}

// ── Alimento ─────────────────────────────────────────────────────────────────

export type RationRow = { batchId: string; heads: number; expectedKgDay: number; actualKgDay: number; deviationPct: number | null };

/** Ración de referencia por cabeza y día (Configuración → Parámetros); incluye madres en gestación y lactancia. */
export async function getRationPerHead(token: string, farmId: string): Promise<Record<string, number>> {
  const r = await get<{ settings: { rationKgPerDay?: Record<string, number> } }>(token, `/farms/${farmId}/production-settings`);
  return r.settings.rationKgPerDay ?? {};
}

/** Ración esperada por lote (kg/día según su sección) y lo dado en promedio los últimos 7 días. */
export async function getRation(token: string, farmId: string): Promise<RationRow[]> {
  return get(token, `/farms/${farmId}/food/ration`);
}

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
  payload: { count: number; cause?: MortalityCause; notes?: string; recordedAt?: string },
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
    warehouseId?: string;
  },
): Promise<{ id?: string } | undefined> {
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
    line?: string;
    origin?: 'BORN' | 'PURCHASED';
    originFarmName?: string;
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

// ── Lotes: dividir, cerrar y alta externa ─────────────────────────────────────

export async function splitBatch(
  token: string,
  farmId: string,
  batchId: string,
  payload: { quantity: number; avgWeightKg?: number; notes?: string },
): Promise<BatchRow> {
  return post(token, `/farms/${farmId}/batches/${batchId}/split`, payload);
}

export async function closeBatch(
  token: string,
  farmId: string,
  batchId: string,
  payload: { status: 'CLOSED'; notes?: string },
): Promise<void> {
  return post(token, `/farms/${farmId}/batches/${batchId}/close`, payload);
}

export async function createExternalBatch(
  token: string,
  farmId: string,
  payload: {
    code: string;
    environmentId: string;
    penId?: string;
    initialQuantity: number;
    avgEntryWeightKg?: number;
    notes?: string;
  },
): Promise<BatchRow> {
  return post(token, `/farms/${farmId}/batches`, { ...payload, origin: 'EXTERNAL' });
}

// ── Nodrizas ──────────────────────────────────────────────────────────────────

/** Lechones muertos en lactancia, con causa (suma al ciclo y va al registro de mortalidad). */
export async function recordPigletDeaths(
  token: string,
  farmId: string,
  animalId: string,
  cycleId: string,
  payload: { count: number; cause: MortalityCause; notes?: string; recordedAt?: string },
): Promise<ReproductiveCycle> {
  return post(token, `/farms/${farmId}/animals/${animalId}/cycles/${cycleId}/piglet-deaths`, payload);
}

export async function fosterPiglets(
  token: string,
  farmId: string,
  animalId: string,
  cycleId: string,
  payload: { toAnimalId: string; count: number; notes?: string },
): Promise<void> {
  return post(token, `/farms/${farmId}/animals/${animalId}/cycles/${cycleId}/foster`, payload);
}

/** Servicio o inseminación. En un ciclo abierto es el primero (pasa a gestación); luego, repeticiones del mismo celo. */
export async function addCycleService(
  token: string,
  farmId: string,
  animalId: string,
  cycleId: string,
  payload: { serviceDate: string; serviceType: ServiceType; boarAnimalId?: string | null; notes?: string; penId?: string | null },
): Promise<ReproductiveCycle> {
  return post(token, `/farms/${farmId}/animals/${animalId}/cycles/${cycleId}/services`, payload);
}

/** Diagnóstico de preñez; si es negativo el ciclo queda fallido (no preñada). */
export async function recordPregnancyCheck(
  token: string,
  farmId: string,
  animalId: string,
  cycleId: string,
  payload: { checkDate: string; method: PregnancyCheckMethod; confirmed: boolean; notes?: string },
): Promise<ReproductiveCycle> {
  return post(token, `/farms/${farmId}/animals/${animalId}/cycles/${cycleId}/pregnancy-check`, payload);
}
