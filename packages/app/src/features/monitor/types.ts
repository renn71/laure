export type EnvironmentType =
  | 'REPRODUCTION'
  | 'QUARANTINE'
  | 'MATERNITY'
  | 'NURSERY'
  | 'REARING'
  | 'FINISHING'
  | 'OTHER';

export type PenStatus = 'empty' | 'occupied' | 'maintenance';
export type AnimalStatus = 'ALIVE' | 'DEAD' | 'SOLD' | 'DISCARDED';

export type EnvironmentSummary = {
  id: string;
  code: string;
  name: string | null;
  type: EnvironmentType;
  barns: { id: string; code: string; name: string | null }[];
};

export type BarnSummary = {
  id: string;
  code: string;
  name: string | null;
  rows: number;
  cols: number;
  _count: { pens: number };
};

export type PenRow = {
  id: string;
  code: string;
  row: number;
  col: number;
  status: PenStatus;
};

export type BarnDetail = BarnSummary & { pens: PenRow[] };

export type AnimalRow = {
  id: string;
  earTag: string;
  status: AnimalStatus;
  penId: string | null;
  pen?: {
    id: string;
    code: string;
    barnId: string;
    barn?: { environmentId: string; environment?: { type: EnvironmentType } } | null;
  } | null;
  reproductiveCycles?: {
    id: string;
    status: CycleStatus;
    actualFarrowDate: string | null;
    expectedFarrowDate: string | null;
    bornAlive: number | null;
  }[];
};

export type BatchRow = {
  id: string;
  code: string;
  currentQuantity: number;
  avgCurrentWeightKg: number | null;
  penId: string | null;
  environmentId: string | null;
  environment?: { id: string; code: string; name: string | null; type: EnvironmentType } | null;
  pen?: { id: string; code: string; barnId: string } | null;
};

export const ENV_TYPE_LABELS: Record<EnvironmentType, string> = {
  REPRODUCTION: 'Reproducción',
  QUARANTINE: 'Cuarentena',
  MATERNITY: 'Maternidad',
  NURSERY: 'Destete',
  REARING: 'Recría',
  FINISHING: 'Engorde',
  OTHER: 'Otro',
};

export const ENV_TYPES: EnvironmentType[] = [
  'REPRODUCTION',
  'QUARANTINE',
  'MATERNITY',
  'NURSERY',
  'REARING',
  'FINISHING',
  'OTHER',
];

export const PEN_STATUS_LABELS: Record<PenStatus, string> = {
  empty: 'Vacía',
  occupied: 'Ocupada',
  maintenance: 'Mant.',
};

export const BATCH_SECTION_TYPES: EnvironmentType[] = ['NURSERY', 'REARING', 'FINISHING'];
export const MOTHER_SERVICE_SECTION_TYPES: EnvironmentType[] = ['REPRODUCTION'];
export const MOTHER_SECTION_TYPES: EnvironmentType[] = ['REPRODUCTION', 'MATERNITY', 'QUARANTINE', 'OTHER'];

// ── Detail types ──────────────────────────────────────────────────────────────

export type FullAnimalRow = {
  id: string;
  earTag: string;
  status: AnimalStatus;
  breed: string | null;
  birthDate: string | null;
  weight: number | null;
  notes: string | null;
  penId: string | null;
  pen: { id: string; code: string } | null;
};

export type AnimalWeightRecord = {
  id: string;
  weight: number;
  notes: string | null;
  recordedAt: string;
};

export type FullBatchRow = {
  id: string;
  code: string;
  status: string;
  origin: string;
  initialQuantity: number;
  currentQuantity: number;
  avgEntryWeightKg: number | null;
  avgCurrentWeightKg: number | null;
  weightTier: BatchWeightTier | null;
  entryDate: string;
  notes: string | null;
  penId: string | null;
  pen: { id: string; code: string } | null;
  motherAnimal: { id: string; earTag: string } | null;
  sourceBatch: { id: string; code: string } | null;
};

export type BatchWeightRecord = {
  id: string;
  avgWeightKg: number;
  quantity: number;
  notes: string | null;
  recordedAt: string;
};

export const ANIMAL_STATUS_LABELS: Record<AnimalStatus, string> = {
  ALIVE: 'Vivo',
  DEAD: 'Muerto',
  SOLD: 'Vendido',
  DISCARDED: 'Descartado',
};

export const BATCH_ORIGIN_LABELS: Record<string, string> = {
  WEANING: 'Destete',
  EXTERNAL: 'Compra externa',
  TRANSFER: 'Transferencia',
};

export type BatchWeightTier = 'HEAVY' | 'MEDIUM' | 'LIGHT';

export const BATCH_WEIGHT_TIER_LABELS: Record<BatchWeightTier, string> = {
  HEAVY: 'Pesado',
  MEDIUM: 'Mediano',
  LIGHT: 'Liviano',
};

export const BATCH_WEIGHT_TIERS: BatchWeightTier[] = ['HEAVY', 'MEDIUM', 'LIGHT'];

// ── Madre: acciones de campo ──────────────────────────────────────────────────

export type MedicineItem = {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
};

export type FoodBagStatus = 'SEALED' | 'OPEN' | 'EMPTY';

export type FoodBag = {
  id: string;
  bagNumber: number;
  weightKg: number;
  status: FoodBagStatus;
  item: { id: string; name: string; unit: string };
};

export type FoodConsumptionRecord = {
  id: string;
  quantityKg: number;
  recordedAt: string;
  bag: { id: string; bagNumber: number; item: { id: string; name: string } };
};

export type BajaReason = 'DEAD' | 'SOLD' | 'DISCARDED';

export const BAJA_REASON_LABELS: Record<BajaReason, string> = {
  DEAD: 'Muerte',
  SOLD: 'Venta',
  DISCARDED: 'Descarte',
};

// ── Ciclo reproductivo ────────────────────────────────────────────────────────

export type CycleStatus = 'OPEN' | 'GESTATING' | 'LACTATING' | 'WEANED' | 'FAILED';
export type ServiceType = 'NATURAL' | 'AI';

export type ReproductiveCycle = {
  id: string;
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
};

export const CYCLE_STATUS_LABELS: Record<CycleStatus, string> = {
  OPEN: 'Abierto',
  GESTATING: 'Gestación',
  LACTATING: 'Lactancia',
  WEANED: 'Destetado',
  FAILED: 'Fallido',
};

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  NATURAL: 'Monta natural',
  AI: 'Inseminación artificial',
};

// ── Destete pendiente ─────────────────────────────────────────────────────────

export type PendingWeaning = {
  id: string;
  cycleNumber: number;
  weaningDate: string;
  weanedCount: number | null;
  assignedCount: number;
  remainingCount: number;
  bornAlive: number | null;
  bornDead: number | null;
  avgBirthWeightKg: number | null;
  avgWeaningWeightKg: number | null;
  actualFarrowDate: string | null;
  notes: string | null;
  mother: { id: string; earTag: string };
};

// ── Verraco ───────────────────────────────────────────────────────────────────

export type BoarRow = {
  id: string;
  earTag: string;
  breed: string | null;
  status: AnimalStatus;
};

// ── Alertas ───────────────────────────────────────────────────────────────────

export type AlertType =
  | 'MORTALITY'
  | 'DISEASE'
  | 'STOCK_LOW'
  | 'PARTO_INMINENTE'
  | 'DESTETE_URGENTE';

export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH';

export type AlertPenLocation = {
  id: string;
  code: string;
  barnId: string;
  barn: { environmentId: string; environment: { type: EnvironmentType } };
};

export type AlertRow = {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  isRead: boolean;
  createdAt: string;
  animal: { id: string; earTag: string; penId: string | null; pen: AlertPenLocation | null } | null;
  pen: AlertPenLocation | null;
};

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  MORTALITY:       'Mortalidad',
  DISEASE:         'Enfermedad',
  STOCK_LOW:       'Stock bajo',
  PARTO_INMINENTE: 'Parto inminente',
  DESTETE_URGENTE: 'Destete urgente',
};

export const ALERT_TYPES: AlertType[] = [
  'MORTALITY',
  'DISEASE',
  'STOCK_LOW',
  'PARTO_INMINENTE',
  'DESTETE_URGENTE',
];

export const ALERT_SEVERITY_ORDER: AlertSeverity[] = ['HIGH', 'MEDIUM', 'LOW'];

export function alertPenLocation(alert: AlertRow): AlertPenLocation | null {
  return alert.pen ?? alert.animal?.pen ?? null;
}
