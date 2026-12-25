import { prisma, MovementType } from "@greeet/database";
import { getInventorySettings } from "./settings.service.js";
import { stockValue, unitCost, type CostEntry } from "../lib/valuation.js";

/**
 * Valor del inventario en Bs. El costo unitario sale de las entradas con costo (compras y entradas manuales)
 * según el método configurado en la granja; se aplica igual a todos los almacenes.
 */
export async function getValuation(farmId: string, warehouseId?: string) {
  const settings = await getInventorySettings(farmId);

  const [items, stocks, entries, warehouses] = await Promise.all([
    prisma.inventoryItem.findMany({ where: { farmId }, select: { id: true, name: true, unit: true, category: true, stock: true }, orderBy: { name: "asc" } }),
    prisma.warehouseStock.findMany({ where: { farmId, ...(warehouseId ? { warehouseId } : {}) }, select: { warehouseId: true, itemId: true, quantity: true } }),
    prisma.inventoryMovement.findMany({
      where: { farmId, type: MovementType.ENTRY, voidedAt: null, unitCostBob: { not: null } },
      select: { itemId: true, quantity: true, unitCostBob: true, recordedAt: true },
    }),
    prisma.warehouse.findMany({ where: { farmId, ...(warehouseId ? { id: warehouseId } : {}) }, select: { id: true, name: true } }),
  ]);

  const entriesByItem = new Map<string, CostEntry[]>();
  for (const e of entries) {
    const list = entriesByItem.get(e.itemId) ?? [];
    list.push({ quantity: e.quantity, unitCostBob: Number(e.unitCostBob!), recordedAt: e.recordedAt });
    entriesByItem.set(e.itemId, list);
  }
  const costByItem = new Map(items.map((i) => [i.id, unitCost(entriesByItem.get(i.id) ?? [], settings.valuationMethod)]));

  const rows = items
    .map((i) => {
      const quantity = warehouseId
        ? stocks.filter((s) => s.itemId === i.id).reduce((a, s) => a + s.quantity, 0)
        : i.stock;
      const cost = costByItem.get(i.id) ?? null;
      return { itemId: i.id, name: i.name, unit: i.unit, category: i.category, quantity, unitCostBob: cost, valueBob: stockValue(quantity, cost) };
    })
    .filter((r) => r.quantity !== 0);

  const byWarehouse = warehouses.map((w) => {
    const value = stocks
      .filter((s) => s.warehouseId === w.id)
      .reduce((acc, s) => acc + (stockValue(s.quantity, costByItem.get(s.itemId) ?? null) ?? 0), 0);
    return { warehouseId: w.id, name: w.name, valueBob: Math.round(value * 100) / 100 };
  });

  return {
    method: settings.valuationMethod,
    totalValueBob: Math.round(rows.reduce((a, r) => a + (r.valueBob ?? 0), 0) * 100) / 100,
    itemsWithoutCost: rows.filter((r) => r.unitCostBob == null).length,
    items: rows,
    byWarehouse,
  };
}
