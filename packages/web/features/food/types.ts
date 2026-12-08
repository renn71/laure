export type FoodBagStatus = "SEALED" | "OPEN" | "EMPTY";

export type FoodBag = {
  id: string;
  farmId: string;
  itemId: string;
  warehouseId: string | null;
  bagNumber: number;
  weightKg: number;
  status: FoodBagStatus;
  openedAt: string | null;
  emptyAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  item: { id: string; name: string; unit: string };
  warehouse?: { id: string; name: string } | null;
  consumptions?: FoodConsumption[];
};

export type FoodConsumption = {
  id: string;
  farmId: string;
  bagId: string;
  penId: string | null;
  userId: string | null;
  quantityKg: number;
  notes: string | null;
  recordedAt: string;
  createdAt: string;
  bag?: { id: string; bagNumber: number; item: { id: string; name: string } };
  pen?: { id: string; code: string } | null;
};

export type StockProjectionEntry = {
  bagId: string;
  bagNumber: number;
  item: { id: string; name: string; unit: string };
  status: FoodBagStatus;
  weightKg: number;
  dailyConsumptionKg: number;
  estimatedDaysRemaining: number | null;
};

export const BAG_STATUS_LABELS: Record<FoodBagStatus, string> = {
  SEALED: "Sellada",
  OPEN: "Abierta",
  EMPTY: "Vacía",
};

export const BAG_STATUS_STYLES: Record<FoodBagStatus, string> = {
  SEALED: "bg-info-soft text-info-soft-foreground border-border",
  OPEN: "bg-success-soft text-success-soft-foreground border-border",
  EMPTY: "bg-muted text-muted-foreground border-border",
};
