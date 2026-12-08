export type EnvironmentType =
  | "REPRODUCTION"
  | "QUARANTINE"
  | "MATERNITY"
  | "NURSERY"
  | "REARING"
  | "GROWING"
  | "FINISHING"
  | "OTHER";

export type PenStatus = "empty" | "occupied" | "maintenance";

export type EnvironmentSummary = {
  id: string;
  farmId: string;
  code: string;
  name: string | null;
  type: EnvironmentType;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  barns: { id: string; code: string; name: string | null; rows: number; cols: number }[];
};

export type BarnSummary = {
  id: string;
  farmId: string;
  environmentId: string;
  code: string;
  name: string | null;
  rows: number;
  cols: number;
  notes: string | null;
  /** Pasillos y puertas del galpón (editor de plano). */
  layout?: import("@/features/site-plan/types").BarnLayout | null;
  createdAt: string;
  updatedAt: string;
  environment: { id: string; code: string; name: string | null; type: EnvironmentType };
  _count: { pens: number };
};

export type BarnDetail = BarnSummary & {
  pens: PenRow[];
};

export type PenRow = {
  id: string;
  farmId: string;
  barnId: string;
  code: string;
  row: number;
  col: number;
  status: PenStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export const ENV_TYPE_LABELS: Record<EnvironmentType, string> = {
  REPRODUCTION: "Reproducción",
  QUARANTINE: "Cuarentena",
  MATERNITY: "Maternidad",
  NURSERY: "Destete",
  REARING: "Recría",
  GROWING: "Crecimiento",
  FINISHING: "Engorde",
  OTHER: "Otro",
};

export const PEN_STATUS_LABELS: Record<PenStatus, string> = {
  empty: "Vacía",
  occupied: "Ocupada",
  maintenance: "Mantenimiento",
};

export const ENV_TYPES: EnvironmentType[] = [
  "REPRODUCTION",
  "QUARANTINE",
  "MATERNITY",
  "NURSERY",
  "REARING",
  "GROWING",
  "FINISHING",
  "OTHER",
];
