export type ObservationType = "GENERAL" | "DEATH" | "DISEASE" | "BEHAVIOR" | "FEEDING";

export const OBSERVATION_TYPE_LABELS: Record<ObservationType, string> = {
  GENERAL:  "General",
  DEATH:    "Muerte",
  DISEASE:  "Enfermedad",
  BEHAVIOR: "Comportamiento",
  FEEDING:  "Alimentación",
};

export const OBSERVATION_TYPES: ObservationType[] = ["GENERAL", "DEATH", "DISEASE", "BEHAVIOR", "FEEDING"];

export type ObservationPayload = {
  farmId: string;
  penId?: string;
  animalId?: string;
  type: ObservationType;
  notes?: string;
  recordedAt: string;
};

export type PendingObservation = ObservationPayload & { _localId: string };
