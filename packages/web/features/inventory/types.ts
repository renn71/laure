export type InventoryCategory = "MEDICINE" | "FOOD" | "TOOL" | "OTHER";
export type MovementType = "ENTRY" | "EXIT" | "ANIMAL_TREATMENT" | "BATCH_TREATMENT" | "ADJUSTMENT" | "DISCARD" | "TRANSFER_OUT" | "TRANSFER_IN";

export type InventoryItem = {
  id: string;
  farmId: string;
  name: string;
  category: InventoryCategory;
  unit: string;
  stock: number;
  minStock: number | null;
  withdrawalDays?: number | null;
  notes: string | null;
  specs: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
  /** Salió de un almacén y todavía no llegó al otro (no está en `stock`). */
  inTransit?: number;
  /** Stock por almacén (el total está en `stock`). */
  stocks?: { warehouseId: string; quantity: number; minStock: number | null; warehouse: { id: string; name: string; isActive: boolean } }[];
  /** Solo al filtrar por almacén: existencia en ese almacén. */
  warehouseStock?: number;
  warehouseMinStock?: number | null;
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
  balanceAfter?: number | null;
  lotNumber?: string | null;
  voidedAt?: string | null;
  batch?: { id: string; code: string } | null;
  warehouse?: { id: string; name: string } | null;
  targetWarehouse?: { id: string; name: string } | null;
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
  TRANSFER_OUT: "Transferencia (salida)",
  TRANSFER_IN: "Transferencia (entrada)",
};

export const MOVEMENT_TYPES: MovementType[] = ["ENTRY", "EXIT", "ANIMAL_TREATMENT", "BATCH_TREATMENT", "ADJUSTMENT", "DISCARD"];

export const MOVEMENT_TYPE_STYLES: Record<MovementType, string> = {
  ENTRY: "bg-success-soft text-success-soft-foreground border-border",
  EXIT: "bg-muted text-muted-foreground border-border",
  ANIMAL_TREATMENT: "bg-info-soft text-info-soft-foreground border-border",
  BATCH_TREATMENT: "bg-info-soft text-info-soft-foreground border-border",
  ADJUSTMENT: "bg-warning-soft text-warning-soft-foreground border-border",
  DISCARD: "bg-danger-soft text-danger-soft-foreground border-border",
  TRANSFER_OUT: "bg-accent-soft text-accent-soft-foreground border-border",
  TRANSFER_IN: "bg-accent-soft text-accent-soft-foreground border-border",
};

export const INVENTORY_CATEGORY_STYLES: Record<InventoryCategory, string> = {
  MEDICINE: "bg-danger-soft text-danger-soft-foreground border-border",
  FOOD: "bg-warning-soft text-warning-soft-foreground border-border",
  TOOL: "bg-muted text-muted-foreground border-border",
  OTHER: "bg-muted text-muted-foreground border-border",
};

/** Basta uno para "Registrar movimiento"; las entradas y los ajustes piden el primero. */
export const MOVEMENT_PERMISSIONS = ["warehouse.movements.create", "medicine.treatments.create", "warehouse.food.feed"];
