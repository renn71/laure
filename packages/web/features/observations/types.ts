export type ObservationType = "GENERAL" | "DEATH" | "DISEASE" | "BEHAVIOR" | "FEEDING";
export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH";
export type AlertType = "PARTO_INMINENTE" | "DESTETE_URGENTE" | "STOCK_LOW" | "MORTALITY" | "DISEASE";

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
  GENERAL:  "bg-slate-100 text-slate-700 border-slate-300",
  DEATH:    "bg-red-100 text-red-800 border-red-300",
  DISEASE:  "bg-amber-100 text-amber-800 border-amber-300",
  BEHAVIOR: "bg-blue-100 text-blue-800 border-blue-300",
  FEEDING:  "bg-green-100 text-green-800 border-green-300",
};

export const ALERT_SEVERITY_STYLES: Record<AlertSeverity, string> = {
  LOW:    "bg-slate-100 text-slate-700 border-slate-300",
  MEDIUM: "bg-amber-100 text-amber-800 border-amber-300",
  HIGH:   "bg-red-100 text-red-800 border-red-300",
};

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  PARTO_INMINENTE: "Parto inminente",
  DESTETE_URGENTE: "Destete urgente",
  STOCK_LOW:       "Stock bajo",
  MORTALITY:       "Mortalidad",
  DISEASE:         "Enfermedad",
};
