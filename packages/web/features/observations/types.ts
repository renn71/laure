export type ObservationType = "GENERAL" | "DEATH" | "DISEASE" | "BEHAVIOR" | "FEEDING";
export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH";
export type AlertType = "PARTO_INMINENTE" | "DESTETE_URGENTE" | "LOTE_LISTO" | "MADRE_VACIA" | "LOTE_ESTANCIA" | "LOT_EXPIRING" | "HEALTH_DUE" | "TASK_OVERDUE" | "WITHDRAWAL_ACTIVE" | "HEAT_EXPECTED" | "STOCK_LOW" | "MORTALITY" | "DISEASE";

export type ObservationRow = {
  id: string;
  farmId: string;
  penId: string | null;
  animalId: string | null;
  userId: string | null;
  type: ObservationType;
  notes: string | null;
  recordedAt: string;
  createdAt: string;
  pen: { id: string; code: string } | null;
  animal: { id: string; earTag: string } | null;
  photos?: { id: string }[];
};

export type AlertRow = {
  id: string;
  farmId: string;
  type: AlertType;
  severity: AlertSeverity;
  penId: string | null;
  animalId: string | null;
  message: string;
  isRead: boolean;
  resolvedAt: string | null;
  createdAt: string;
  pen: { id: string; code: string } | null;
  animal: { id: string; earTag: string } | null;
};

export const OBSERVATION_TYPES: ObservationType[] = ["GENERAL", "DEATH", "DISEASE", "BEHAVIOR", "FEEDING"];

export const OBSERVATION_TYPE_LABELS: Record<ObservationType, string> = {
  GENERAL:  "General",
  DEATH:    "Muerte",
  DISEASE:  "Enfermedad",
  BEHAVIOR: "Comportamiento",
  FEEDING:  "Alimentación",
};

export const OBSERVATION_TYPE_STYLES: Record<ObservationType, string> = {
  GENERAL:  "bg-muted text-muted-foreground border-border",
  DEATH:    "bg-danger-soft text-danger-soft-foreground border-border",
  DISEASE:  "bg-warning-soft text-warning-soft-foreground border-border",
  BEHAVIOR: "bg-info-soft text-info-soft-foreground border-border",
  FEEDING:  "bg-success-soft text-success-soft-foreground border-border",
};

export const ALERT_SEVERITY_STYLES: Record<AlertSeverity, string> = {
  LOW:    "bg-muted text-muted-foreground border-border",
  MEDIUM: "bg-warning-soft text-warning-soft-foreground border-border",
  HIGH:   "bg-danger-soft text-danger-soft-foreground border-border",
};

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  PARTO_INMINENTE: "Parto inminente",
  DESTETE_URGENTE: "Destete urgente",
  LOTE_LISTO:      "Lote listo para venta",
  MADRE_VACIA:     "Madre sin servicio",
  LOTE_ESTANCIA:   "Lote con estancia excedida",
  LOT_EXPIRING:    "Lote de almacén por vencer",
  HEALTH_DUE:      "Sanidad pendiente",
  TASK_OVERDUE:    "Tarea vencida",
  WITHDRAWAL_ACTIVE: "Retiro de medicamento activo",
  HEAT_EXPECTED:   "Celo esperado",
  STOCK_LOW:       "Stock bajo",
  MORTALITY:       "Mortalidad",
  DISEASE:         "Enfermedad",
};
