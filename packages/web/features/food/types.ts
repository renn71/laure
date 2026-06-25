export type FoodBagStatus = "SEALED" | "OPEN" | "EMPTY";

export type FoodBag = {
  id: string;
  farmId: string;
  itemId: string;
  bagNumber: number;
  weightKg: number;
  status: FoodBagStatus;
  openedAt: string | null;
  emptyAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  item: { id: string; name: string; unit: string };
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
  SEALED: "bg-blue-100 text-blue-800 border-blue-300",
  OPEN: "bg-green-100 text-green-800 border-green-300",
  EMPTY: "bg-slate-100 text-slate-500 border-slate-300",
};
