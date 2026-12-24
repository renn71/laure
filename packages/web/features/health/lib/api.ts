import { apiFetch, readJson as json } from "@/lib/api";

export type HealthTargetType = "MOTHER" | "BOAR" | "BATCH";
export type HealthAnchor =
  | "DAYS_AFTER_SERVICE"
  | "DAYS_BEFORE_FARROW"
  | "DAYS_AFTER_FARROW"
  | "DAYS_AFTER_WEANING"
  | "BATCH_AGE_DAYS"
  | "EVERY_N_DAYS";

export type HealthProtocol = {
  id: string;
  name: string;
  targetType: HealthTargetType;
  anchor: HealthAnchor;
  offsetDays: number;
  inventoryItemId: string | null;
  notes: string | null;
  isActive: boolean;
};

export type HealthProtocolInput = Omit<HealthProtocol, "id" | "isActive"> & { isActive?: boolean };

export const TARGET_LABELS: Record<HealthTargetType, string> = {
  MOTHER: "Madres",
  BOAR: "Verracos",
  BATCH: "Lotes",
};

/** Hitos permitidos por tipo de animal (igual que en la API). */
export const ANCHORS_BY_TARGET: Record<HealthTargetType, HealthAnchor[]> = {
  MOTHER: ["DAYS_AFTER_SERVICE", "DAYS_BEFORE_FARROW", "DAYS_AFTER_FARROW", "DAYS_AFTER_WEANING", "EVERY_N_DAYS"],
  BOAR: ["EVERY_N_DAYS"],
  BATCH: ["BATCH_AGE_DAYS", "EVERY_N_DAYS"],
};

export const ANCHOR_LABELS: Record<HealthAnchor, string> = {
  DAYS_AFTER_SERVICE: "Días después del servicio",
  DAYS_BEFORE_FARROW: "Días antes del parto esperado",
  DAYS_AFTER_FARROW: "Días después del parto",
  DAYS_AFTER_WEANING: "Días después del destete",
  BATCH_AGE_DAYS: "Días desde el ingreso del lote",
  EVERY_N_DAYS: "Repetir cada N días",
};


const base = (farmId: string) => `/farms/${farmId}/health-protocols`;

export async function listHealthProtocols(farmId: string): Promise<HealthProtocol[]> {
  return json(await apiFetch(base(farmId)));
}

/** Aplicación calculada que todavía no tiene tarea (se crea 7 días antes). */
export type UpcomingApplication = { protocolId: string; name: string; label: string; dueDate: string };

export async function listUpcomingApplications(farmId: string): Promise<UpcomingApplication[]> {
  return json(await apiFetch(`${base(farmId)}/upcoming`));
}

export async function createHealthProtocol(farmId: string, body: HealthProtocolInput): Promise<HealthProtocol> {
  return json(await apiFetch(base(farmId), { method: "POST", json: body }));
}

export async function updateHealthProtocol(
  farmId: string,
  id: string,
  body: Partial<HealthProtocolInput>,
): Promise<HealthProtocol> {
  return json(await apiFetch(`${base(farmId)}/${id}`, { method: "PATCH", json: body }));
}

export async function deleteHealthProtocol(farmId: string, id: string): Promise<void> {
  return json(await apiFetch(`${base(farmId)}/${id}`, { method: "DELETE" }));
}

/** Descripción legible de cuándo se programa el protocolo. */
export function describeSchedule(p: Pick<HealthProtocol, "anchor" | "offsetDays">): string {
  const days = `${p.offsetDays} ${p.offsetDays === 1 ? "día" : "días"}`;
  switch (p.anchor) {
    case "DAYS_AFTER_SERVICE": return `${days} después del servicio`;
    case "DAYS_BEFORE_FARROW": return `${days} antes del parto`;
    case "DAYS_AFTER_FARROW": return `${days} después del parto`;
    case "DAYS_AFTER_WEANING": return `${days} después del destete`;
    case "BATCH_AGE_DAYS": return `${days} después del ingreso del lote`;
    case "EVERY_N_DAYS": return p.offsetDays === 1 ? "Todos los días" : `Cada ${days}`;
  }
}
