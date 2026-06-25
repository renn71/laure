export type AnimalType = "MOTHER" | "PIGLET" | "BOAR";
export type AnimalStatus = "ALIVE" | "DEAD" | "SOLD" | "DISCARDED";
export type CycleStatus = "OPEN" | "GESTATING" | "LACTATING" | "WEANED" | "CLOSED";

export type ReproductiveCycleSummary = {
  id: string;
  status: CycleStatus;
  actualFarrowDate: string | null;
  expectedFarrowDate: string | null;
  bornAlive: number | null;
};

export type PenRef = { id: string; code: string; barnId: string };
export type PenOption = { id: string; code: string; barnId: string; status: string; row: number; col: number };
export type PenDetailRef = { id: string; code: string; barn: { id: string; name: string } };

export type AnimalRow = {
  id: string;
  farmId: string;
  penId: string | null;
  earTag: string;
  type: AnimalType;
  status: AnimalStatus;
  breed: string | null;
  birthDate: string | null;
  weight: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  pen: PenRef | null;
  reproductiveCycles?: ReproductiveCycleSummary[];
};

export type LocationHistoryEntry = {
  id: string;
  animalId: string;
  penId: string;
  enteredAt: string;
  exitedAt: string | null;
  notes: string | null;
  pen: PenDetailRef;
};

export const ANIMAL_TYPE_LABELS: Record<AnimalType, string> = {
  MOTHER: "Madre",
  PIGLET: "Lechón",
  BOAR: "Verraco",
};

export const ANIMAL_STATUS_LABELS: Record<AnimalStatus, string> = {
  ALIVE: "Vivo",
  DEAD: "Muerto",
  SOLD: "Vendido",
  DISCARDED: "Descartado",
};

export const ANIMAL_TYPES: AnimalType[] = ["MOTHER", "PIGLET", "BOAR"];
export const ANIMAL_STATUSES: AnimalStatus[] = ["ALIVE", "DEAD", "SOLD", "DISCARDED"];

export const ANIMAL_STATUS_STYLES: Record<AnimalStatus, string> = {
  ALIVE: "bg-green-100 text-green-800 border-green-300",
  DEAD: "bg-slate-100 text-slate-700 border-slate-300",
  SOLD: "bg-blue-100 text-blue-800 border-blue-300",
  DISCARDED: "bg-amber-100 text-amber-800 border-amber-300",
};

export type WeightRecord = {
  id: string;
  farmId: string;
  animalId: string;
  userId: string | null;
  weight: number;
  notes: string | null;
  recordedAt: string;
  createdAt: string;
};

export type AnimalActivityAction =
  | "REGISTERED"
  | "STATUS_CHANGE"
  | "PEN_MOVE"
  | "PEN_REMOVED"
  | "WEIGHT_RECORDED"
  | "WEIGHT_DELETED"
  | "FOOD_GIVEN"
  | "OBSERVATION_ADDED"
  | "TREATMENT_APPLIED"
  | "UPDATED";

export type AnimalActivityLog = {
  id: string;
  farmId: string;
  animalId: string;
  userId: string | null;
  action: AnimalActivityAction;
  details: Record<string, unknown> | null;
  notes: string | null;
  recordedAt: string;
  createdAt: string;
  user: { id: string; firstName: string; lastName: string } | null;
};

export type AnimalTreatment = {
  id: string;
  farmId: string;
  itemId: string;
  animalId: string | null;
  userId: string | null;
  type: string;
  quantity: number;
  notes: string | null;
  diagnosis: string | null;
  recordedAt: string;
  createdAt: string;
  item: { id: string; name: string; unit: string; category: string };
};
