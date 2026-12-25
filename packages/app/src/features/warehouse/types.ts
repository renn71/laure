import { parseDecimal } from '@/lib/format';

export type Warehouse = { id: string; name: string; isDefault: boolean; isActive?: boolean };
export type Category = 'MEDICINE' | 'TOOL' | 'FOOD' | 'OTHER';
export type StockItem = {
  id: string;
  name: string;
  category: Category;
  unit: string;
  stock: number;
  minStock: number | null;
  /** Salió de un almacén y todavía no llegó al otro (no está en `stock`). */
  inTransit?: number;
  stocks: { warehouseId: string; quantity: number; warehouse: { name: string } }[];
};

export type Transfer = {
  id: string;
  number: number;
  fromWarehouse: { name: string };
  toWarehouse: { name: string };
  lines: { itemId: string; quantity: number; item: { name: string; unit: string } }[];
};

/** Compra pedida que todavía no llegó, sin precios. */
export type PendingOrder = {
  id: string;
  supplier: { name: string };
  warehouse: { id: string } | null;
  lines: { id: string; description: string; quantity: number; unit: string; item: { name: string; unit: string; category: Category } | null }[];
};

export type Lot = {
  id: string;
  itemId: string;
  lotNumber: string;
  expiresAt: string;
  quantity: number;
  item: { name: string; unit: string };
  warehouse: { id: string; name: string } | null;
};

export type Count = {
  id: string;
  number: number;
  status: 'DRAFT' | 'APPLIED' | 'CANCELLED';
  createdAt: string;
  warehouse: { id: string; name: string };
  summary: { total: number; counted: number; withDifference: number };
};
export type CountDetail = Count & {
  lines: { itemId: string; systemQuantity: number; countedQuantity: number | null; item: { name: string; unit: string; category: Category } }[];
};

/** Almacenes que puede usar la persona y cuál va primero. */
export type WarehouseContext = { warehouses: Warehouse[]; preferredWarehouseId: string | null; settings: { transferMode: 'INSTANT' | 'WITH_RECEIPT' } };

export const CATEGORY_LABELS: Record<Category, string> = { MEDICINE: 'Medicamento', TOOL: 'Herramienta', FOOD: 'Alimento', OTHER: 'Otro' };

/** Número escrito a mano: vacío o negativo no vale. */
export function parseQuantity(text: string): number | null {
  const n = parseDecimal(text);
  return n != null && n >= 0 ? n : null;
}

/** En los envases el vencimiento viene como mes y año: se toma el último día del mes. */
export function expiryIso(text: string): string | null {
  const m = /^\s*(\d{1,2})\s*[/-]\s*(\d{4})\s*$/.exec(text);
  if (!m) return null;
  const month = Number(m[1]);
  if (month < 1 || month > 12) return null;
  return new Date(Date.UTC(Number(m[2]), month, 0, 12)).toISOString();
}

/** Lote y vencimiento van juntos: o los dos, o ninguno. */
export function lotProblem(lot: string, expiry: string): string | null {
  if (!lot.trim() && !expiry.trim()) return null;
  return lot.trim() && expiryIso(expiry) ? null : 'Escribe el lote y el vencimiento como mes/año (08/2027)';
}
