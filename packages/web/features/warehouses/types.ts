import type { InventoryCategory, MovementType } from "@/features/inventory/types";

export type PersonRef = { id: string; firstName: string; lastName: string };

export type Warehouse = {
  id: string;
  farmId: string;
  name: string;
  code: string | null;
  description: string | null;
  location: string | null;
  responsibleId: string | null;
  responsible: PersonRef | null;
  /** Usuarios asignados al almacén. */
  members: PersonRef[];
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  /** Insumos con stock > 0 (solo en el listado). */
  itemCount?: number;
  /** Insumos por debajo del mínimo propio del almacén (solo en el listado). */
  lowStockCount?: number;
};

export type WarehouseStockRow = {
  id: string;
  warehouseId: string;
  itemId: string;
  quantity: number;
  minStock: number | null;
  item: { id: string; name: string; category: InventoryCategory; unit: string; minStock: number | null };
};

export type WarehouseDetail = Warehouse & {
  stocks: WarehouseStockRow[];
  foodBags: Partial<Record<"SEALED" | "OPEN", number>>;
};

export type WarehouseInput = {
  name: string;
  code?: string | null;
  description?: string | null;
  location?: string | null;
  responsibleId?: string | null;
  memberIds?: string[];
  isDefault?: boolean;
  isActive?: boolean;
};

// ── Configuración ─────────────────────────────────────────────────────────────

export type FoodStockMode = "BAGS_ONLY" | "DEDUCT_ON_CONSUMPTION";
export type MobileWarehouseMode = "DEFAULT" | "ASSIGNED" | "CHOOSE";
export type TransferMode = "INSTANT" | "WITH_RECEIPT";
export type ValuationMethod = "AVERAGE" | "LAST_COST";

export type InventorySettings = {
  foodStockMode: FoodStockMode;
  mobileWarehouseMode: MobileWarehouseMode;
  restrictToAssignedWarehouses: boolean;
  transferMode: TransferMode;
  allowNegativeStock: boolean;
  valuationMethod: ValuationMethod;
  showValuation: boolean;
};
export type InventorySettingKey = keyof InventorySettings;

export type InventorySettingsPayload = { settings: InventorySettings; locks: InventorySettingKey[] };

export type InventoryContext = {
  settings: InventorySettings;
  warehouses: { id: string; name: string; code: string | null; isDefault: boolean }[];
  assignedWarehouseIds: string[];
  defaultWarehouseId: string;
  preferredWarehouseId: string | null;
  restricted: boolean;
  canChooseWarehouse: boolean;
};

// ── Kardex ────────────────────────────────────────────────────────────────────

export type KardexMovement = {
  id: string;
  itemId: string;
  type: MovementType;
  quantity: number;
  balanceAfter: number | null;
  unitCostBob: number | null;
  notes: string | null;
  diagnosis: string | null;
  recordedAt: string;
  createdAt: string;
  warehouseId: string | null;
  targetWarehouseId: string | null;
  item: { id: string; name: string; unit: string; category: InventoryCategory };
  animal: { id: string; earTag: string } | null;
  batch: { id: string; code: string } | null;
  user: PersonRef | null;
  warehouse: { id: string; name: string } | null;
  targetWarehouse: { id: string; name: string } | null;
  transfer: { id: string; number: number; status: TransferStatus } | null;
  count: { id: string; number: number } | null;
  /** Anulado: no cuenta en costos ni reportes. */
  voidedAt?: string | null;
};

export type KardexPage = { items: KardexMovement[]; total: number; page: number; pageSize: number; pageCount: number };

/** Cada movimiento afecta a un solo almacén: entra (+), sale (−) o fija el saldo (= conteo/ajuste). */
export function movementDirection(m: Pick<KardexMovement, "type">): "in" | "out" | "set" {
  if (m.type === "ADJUSTMENT") return "set";
  return m.type === "ENTRY" || m.type === "TRANSFER_IN" ? "in" : "out";
}

export const isTransfer = (t: MovementType) => t === "TRANSFER_OUT" || t === "TRANSFER_IN";

// ── Transferencias ────────────────────────────────────────────────────────────

export type TransferStatus = "IN_TRANSIT" | "RECEIVED" | "CANCELLED";

export const TRANSFER_STATUS_LABELS: Record<TransferStatus, string> = {
  IN_TRANSIT: "En tránsito",
  RECEIVED: "Recibida",
  CANCELLED: "Anulada",
};

export type InventoryTransfer = {
  id: string;
  number: number;
  status: TransferStatus;
  notes: string | null;
  sentAt: string;
  receivedAt: string | null;
  cancelledAt: string | null;
  fromWarehouse: { id: string; name: string };
  toWarehouse: { id: string; name: string };
  createdBy: PersonRef | null;
  receivedBy: PersonRef | null;
  lines: { id: string; itemId: string; quantity: number; receivedQuantity?: number | null; item: { id: string; name: string; unit: string; category: InventoryCategory } }[];
};

/** Pedido de compra que todavía no llegó, sin precios. */
export type PendingOrder = {
  id: string;
  purchasedAt: string;
  notes: string | null;
  supplier: { id: string; name: string };
  warehouse: { id: string; name: string } | null;
  lines: { id: string; itemId: string | null; description: string; quantity: number; unit: string; bagWeightKg: number | null; item: { name: string; unit: string; category: InventoryCategory } | null }[];
};

export type TransferInput = {
  fromWarehouseId: string;
  toWarehouseId: string;
  lines: { itemId: string; quantity: number }[];
  notes?: string;
};

// ── Conteos ───────────────────────────────────────────────────────────────────

export type CountStatus = "DRAFT" | "APPLIED" | "CANCELLED";

export const COUNT_STATUS_LABELS: Record<CountStatus, string> = {
  DRAFT: "En curso",
  APPLIED: "Aplicado",
  CANCELLED: "Anulado",
};

export type CountSummary = { total: number; counted: number; pending: number; withDifference: number; surplus: number; shortage: number };

export type InventoryCount = {
  id: string;
  number: number;
  status: CountStatus;
  notes: string | null;
  createdAt: string;
  appliedAt: string | null;
  warehouse: { id: string; name: string };
  createdBy: PersonRef | null;
  appliedBy: PersonRef | null;
  summary: CountSummary;
};

export type InventoryCountDetail = InventoryCount & {
  lines: {
    id: string;
    itemId: string;
    systemQuantity: number;
    countedQuantity: number | null;
    item: { id: string; name: string; unit: string; category: InventoryCategory };
  }[];
};

// ── Valorización ──────────────────────────────────────────────────────────────

export type Valuation = {
  method: ValuationMethod;
  totalValueBob: number;
  itemsWithoutCost: number;
  items: { itemId: string; name: string; unit: string; category: InventoryCategory; quantity: number; unitCostBob: number | null; valueBob: number | null }[];
  byWarehouse: { warehouseId: string; name: string; valueBob: number }[];
};

export function bob(n: number) {
  return new Intl.NumberFormat("es-BO", { style: "currency", currency: "BOB", maximumFractionDigits: 2 }).format(n);
}
