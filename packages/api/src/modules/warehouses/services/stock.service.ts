import { prisma, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { fmtQty } from "../../../lib/format.js";
import { planAlerts, type WantedAlert } from "../../alerts/lib/plan-alerts.js";

/**
 * Núcleo de stock por almacén. Todo cambio de existencias pasa por aquí para mantener
 * `WarehouseStock.quantity` (por almacén) e `InventoryItem.stock` (total de la granja) sincronizados.
 */

type Db = Prisma.TransactionClient | typeof prisma;

export const DEFAULT_WAREHOUSE_NAME = "Almacén principal";

/** Almacén por defecto de la granja; lo crea si la granja aún no tiene ninguno. */
export async function getDefaultWarehouse(db: Db, farmId: string) {
  const current = await db.warehouse.findFirst({ where: { farmId, isDefault: true } });
  if (current) return current;

  // Sin marcado por defecto: se promueve el primero activo, o se crea uno nuevo.
  const firstActive = await db.warehouse.findFirst({ where: { farmId, isActive: true }, orderBy: { createdAt: "asc" } });
  if (firstActive) return db.warehouse.update({ where: { id: firstActive.id }, data: { isDefault: true } });

  return db.warehouse.create({ data: { farmId, name: DEFAULT_WAREHOUSE_NAME, isDefault: true } });
}

/** Valida que el almacén sea de la granja y esté activo; sin id usa el almacén por defecto. */
export async function resolveWarehouse(db: Db, farmId: string, warehouseId?: string | null) {
  if (!warehouseId) return getDefaultWarehouse(db, farmId);
  const warehouse = await db.warehouse.findFirst({ where: { id: warehouseId, farmId } });
  if (!warehouse) throw new AppError(404, "Almacén no encontrado", "WAREHOUSE_NOT_FOUND");
  if (!warehouse.isActive) throw new AppError(400, `El almacén "${warehouse.name}" está inactivo`, "WAREHOUSE_INACTIVE");
  return warehouse;
}

export async function getWarehouseQuantity(db: Db, warehouseId: string, itemId: string): Promise<number> {
  const row = await db.warehouseStock.findUnique({ where: { warehouseId_itemId: { warehouseId, itemId } } });
  return row?.quantity ?? 0;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Suma `delta` (puede ser negativo) al stock del insumo en el almacén y al total.
 * Falla si el almacén quedaría en negativo. Devuelve el saldo del almacén tras el cambio.
 */
export async function applyStockDelta(
  tx: Prisma.TransactionClient,
  args: { farmId: string; warehouseId: string; itemId: string; delta: number; allowNegative?: boolean },
): Promise<number> {
  const { farmId, warehouseId, itemId, delta } = args;
  const d = round(delta);
  const key = { warehouseId_itemId: { warehouseId, itemId } };
  // Cambio atómico: con concurrencia, dos salidas no pueden dejar el almacén en negativo.
  if (d < 0 && !args.allowNegative) {
    const res = await tx.warehouseStock.updateMany({
      where: { warehouseId, itemId, quantity: { gte: -d - 0.0005 } },
      data: { quantity: { increment: d } },
    });
    if (res.count === 0) {
      const current = await getWarehouseQuantity(tx, warehouseId, itemId);
      const wh = await tx.warehouse.findUnique({ where: { id: warehouseId }, select: { name: true } });
      throw new AppError(400, `Stock insuficiente en ${wh?.name ?? "el almacén"} (disponible: ${fmtQty(current)})`, "INSUFFICIENT_STOCK");
    }
  } else {
    await tx.warehouseStock.upsert({
      where: key,
      create: { farmId, warehouseId, itemId, quantity: d },
      update: { quantity: { increment: d } },
    });
  }
  // Sumar decimales en la base deja restos (4289.899999999997): se guarda redondeado. La fila ya está
  // bloqueada por el cambio anterior, así que nadie la toca entre la lectura y esta escritura.
  const raw = await getWarehouseQuantity(tx, warehouseId, itemId);
  const next = round(raw);
  if (next !== raw) await tx.warehouseStock.update({ where: key, data: { quantity: next } });
  const item = await tx.inventoryItem.update({ where: { id: itemId }, data: { stock: { increment: d } } });
  if (round(item.stock) !== item.stock) await tx.inventoryItem.update({ where: { id: itemId }, data: { stock: round(item.stock) } });
  return next;
}

/** Fija el stock del almacén en un valor absoluto (conteo físico). Devuelve la diferencia aplicada. */
export async function setStockAbsolute(
  tx: Prisma.TransactionClient,
  args: { farmId: string; warehouseId: string; itemId: string; quantity: number },
): Promise<number> {
  const current = await getWarehouseQuantity(tx, args.warehouseId, args.itemId);
  const delta = round(args.quantity - current);
  await applyStockDelta(tx, { ...args, delta });
  return delta;
}

/** Recalcula `InventoryItem.stock` desde los almacenes (por si algo quedó desfasado). */
export async function recomputeItemTotal(db: Db, itemId: string) {
  const agg = await db.warehouseStock.aggregate({ where: { itemId }, _sum: { quantity: true } });
  const total = round(agg._sum.quantity ?? 0);
  await db.inventoryItem.update({ where: { id: itemId }, data: { stock: total } });
  return total;
}

/** Avisos de stock bajo: el total del insumo contra su mínimo y cada almacén contra el suyo, si lo tiene. */
export async function lowStockAlerts(farmId: string, itemId?: string): Promise<WantedAlert[]> {
  const [items, rows] = await Promise.all([
    prisma.inventoryItem.findMany({ where: { farmId, id: itemId, minStock: { not: null } }, select: { name: true, unit: true, stock: true, minStock: true } }),
    prisma.warehouseStock.findMany({
      where: { farmId, itemId, minStock: { not: null } },
      select: { quantity: true, minStock: true, warehouse: { select: { name: true } }, item: { select: { name: true, unit: true } } },
    }),
  ]);
  const wanted: WantedAlert[] = [];
  const add = (prefix: string, quantity: number, min: number, unit: string, legacy: string[] = []) => {
    if (quantity > min) return;
    wanted.push({
      type: "STOCK_LOW",
      severity: quantity <= 0 ? "HIGH" : "MEDIUM",
      match: [prefix, ...legacy],
      message: `${prefix}${fmtQty(quantity)} ${unit} (mín: ${fmtQty(min)})`,
    });
  };
  for (const i of items) add(`Stock bajo: ${i.name} — `, i.stock, i.minStock!, i.unit, [`${i.name}: stock bajo (`]);
  for (const r of rows) add(`Stock bajo en ${r.warehouse.name}: ${r.item.name} — `, r.quantity, r.minStock!, r.item.unit);
  return wanted;
}

/** Crea o actualiza los avisos de stock bajo de un insumo tras un movimiento (los que ya no van los cierra `generateAlerts`). */
export async function checkStockLow(farmId: string, itemId: string) {
  const wanted = await lowStockAlerts(farmId, itemId);
  if (wanted.length === 0) return;
  const open = await prisma.alert.findMany({ where: { farmId, type: "STOCK_LOW", resolvedAt: null }, orderBy: { createdAt: "asc" } });
  const plan = planAlerts(open, wanted);
  for (const u of plan.update) await prisma.alert.update({ where: { id: u.id }, data: u.data });
  for (const w of plan.create) await prisma.alert.create({ data: { farmId, type: w.type, severity: w.severity, message: w.message } });
}
