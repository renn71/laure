import type { EnvironmentType } from "@/features/infrastructure/types";

export type BatchOrigin = "WEANING" | "EXTERNAL" | "TRANSFER";
export type BatchStatus = "ACTIVE" | "TRANSFERRED" | "SOLD" | "CLOSED";

export type BatchEnvironment = {
  id: string;
  code: string;
  name: string | null;
  type: EnvironmentType;
};

export type BatchPen = {
  id: string;
  code: string;
  barnId: string;
};

export type BatchRow = {
  id: string;
  farmId: string;
  code: string;
  environmentId: string;
  penId: string | null;
  origin: BatchOrigin;
  status: BatchStatus;
  initialQuantity: number;
  currentQuantity: number;
  avgEntryWeightKg: number | null;
  avgCurrentWeightKg: number | null;
  entryDate: string;
  motherAnimalId: string | null;
  sourceBatchId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  environment: BatchEnvironment;
  pen: BatchPen | null;
  motherAnimal: { id: string; earTag: string } | null;
  sourceBatch: { id: string; code: string } | null;
  quarantineUntil?: string | null;
  withdrawalUntil?: string | null;
};

export type BatchWeightRecord = {
  id: string;
  farmId: string;
  batchId: string;
  userId: string | null;
  avgWeightKg: number;
  quantity: number;
  notes: string | null;
  recordedAt: string;
  createdAt: string;
  user: { id: string; firstName: string; lastName: string } | null;
};

export const BATCH_ORIGIN_LABELS: Record<BatchOrigin, string> = {
  WEANING: "Destete",
  EXTERNAL: "Compra externa",
  TRANSFER: "Transferencia",
};

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  ACTIVE: "Activo",
  TRANSFERRED: "Transferido",
  SOLD: "Vendido",
  CLOSED: "Cerrado",
};

export const BATCH_STATUS_STYLES: Record<BatchStatus, string> = {
  ACTIVE: "bg-success-soft text-success-soft-foreground border-border",
  TRANSFERRED: "bg-info-soft text-info-soft-foreground border-border",
  SOLD: "bg-accent-soft text-accent-soft-foreground border-border",
  CLOSED: "bg-muted text-muted-foreground border-border",
};

export const BATCH_STATUSES: BatchStatus[] = ["ACTIVE", "TRANSFERRED", "SOLD", "CLOSED"];

export type BatchActivityAction =
  | "CREATED"
  | "WEIGHT_RECORDED"
  | "WEIGHT_DELETED"
  | "TRANSFERRED"
  | "TRANSFER_RECEIVED"
  | "CLOSED"
  | "SOLD"
  | "QUANTITY_UPDATED"
  | "PEN_ASSIGNED"
  | "FOOD_GIVEN"
  | "OBSERVATION_ADDED"
  | "TREATMENT_APPLIED"
  | "UPDATED";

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

export type BatchActivityLog = {
  id: string;
  farmId: string;
  batchId: string;
  userId: string | null;
  action: BatchActivityAction;
  details: Record<string, unknown> | null;
  notes: string | null;
  recordedAt: string;
  createdAt: string;
  user: { id: string; firstName: string; lastName: string } | null;
};
