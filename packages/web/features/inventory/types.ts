export type InventoryCategory = "MEDICINE" | "FOOD" | "TOOL" | "OTHER";
export type MovementType = "ENTRY" | "EXIT" | "ANIMAL_TREATMENT" | "BATCH_TREATMENT" | "ADJUSTMENT" | "DISCARD";

export type InventoryItem = {
  id: string;
  farmId: string;
  name: string;
  category: InventoryCategory;
  unit: string;
  stock: number;
  minStock: number | null;
  notes: string | null;
  specs: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

export type InventoryMovement = {
  id: string;
  farmId: string;
  itemId: string;
  animalId: string | null;
  userId: string | null;
  type: MovementType;
  quantity: number;
  notes: string | null;
  diagnosis: string | null;
  recordedAt: string;
  createdAt: string;
  animal: { id: string; earTag: string } | null;
};

export const INVENTORY_CATEGORY_LABELS: Record<InventoryCategory, string> = {
  MEDICINE: "Medicina",
  FOOD: "Alimento",
  TOOL: "Herramienta",
  OTHER: "Otro",
};

export const INVENTORY_CATEGORIES: InventoryCategory[] = ["MEDICINE", "FOOD", "TOOL", "OTHER"];

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  ENTRY: "Entrada",
  EXIT: "Salida",
  ANIMAL_TREATMENT: "Tratamiento",
  BATCH_TREATMENT: "Tratamiento lote",
  ADJUSTMENT: "Ajuste",
  DISCARD: "Descarte",
};

export const MOVEMENT_TYPES: MovementType[] = ["ENTRY", "EXIT", "ANIMAL_TREATMENT", "BATCH_TREATMENT", "ADJUSTMENT", "DISCARD"];

export const MOVEMENT_TYPE_STYLES: Record<MovementType, string> = {
  ENTRY: "bg-green-100 text-green-800 border-green-300",
  EXIT: "bg-slate-100 text-slate-700 border-slate-300",
  ANIMAL_TREATMENT: "bg-blue-100 text-blue-800 border-blue-300",
  BATCH_TREATMENT: "bg-indigo-100 text-indigo-800 border-indigo-300",
  ADJUSTMENT: "bg-amber-100 text-amber-800 border-amber-300",
  DISCARD: "bg-red-100 text-red-800 border-red-300",
};

export const INVENTORY_CATEGORY_STYLES: Record<InventoryCategory, string> = {
  MEDICINE: "bg-rose-100 text-rose-800 border-rose-300",
  FOOD: "bg-amber-100 text-amber-800 border-amber-300",
  TOOL: "bg-slate-100 text-slate-700 border-slate-300",
  OTHER: "bg-gray-100 text-gray-700 border-gray-300",
};
