import { prisma, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { fmtQty } from "../../../lib/format.js";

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

/**
 * Una sola alerta abierta por insumo/almacén: si ya hay una sin leer, se actualiza su texto y gravedad
 * en lugar de crear otra en cada movimiento.
 */
async function raiseStockAlert(farmId: string, prefix: string, message: string, severity: "HIGH" | "MEDIUM") {
  const open = await prisma.alert.findFirst({
    where: { farmId, type: "STOCK_LOW", isRead: false, resolvedAt: null, message: { startsWith: prefix } },
    select: { id: true },
  });
  if (open) {
    await prisma.alert.update({ where: { id: open.id }, data: { message, severity } });
  } else {
    await prisma.alert.create({ data: { farmId, type: "STOCK_LOW", severity, message } });
  }
}

/** Crea alertas de stock bajo: total del insumo contra su mínimo y, si lo tiene, el almacén contra el suyo. */
export async function checkStockLow(farmId: string, itemId: string, warehouseId?: string | null) {
  const item = await prisma.inventoryItem.findUnique({ where: { id: itemId } });
  if (!item) return;

  if (item.minStock != null && item.stock <= item.minStock) {
    await raiseStockAlert(
      farmId,
      `Stock bajo: ${item.name} — `,
      `Stock bajo: ${item.name} — ${fmtQty(item.stock)} ${item.unit} (mín: ${fmtQty(item.minStock)})`,
      item.stock <= 0 ? "HIGH" : "MEDIUM",
    );
  }

  if (!warehouseId) return;
  const row = await prisma.warehouseStock.findUnique({
    where: { warehouseId_itemId: { warehouseId, itemId } },
    include: { warehouse: { select: { name: true } } },
  });
  if (row?.minStock != null && row.quantity <= row.minStock) {
    await raiseStockAlert(
      farmId,
      `Stock bajo en ${row.warehouse.name}: ${item.name} — `,
      `Stock bajo en ${row.warehouse.name}: ${item.name} — ${fmtQty(row.quantity)} ${item.unit} (mín: ${fmtQty(row.minStock)})`,
      row.quantity <= 0 ? "HIGH" : "MEDIUM",
    );
  }
}
