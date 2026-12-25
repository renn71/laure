import { prisma, FoodBagStatus, InventoryCategory, Prisma } from "@greeet/database";
import type { InventorySettings } from "../lib/settings.js";
import { bagStock, planBagExit, unbackedBags, type BagLeft, type BagTake } from "../lib/bags.js";

/** Mantiene las bolsas de alimento de acuerdo con el stock cuando este cambia por algo que no es el consumo. */

type Tx = Prisma.TransactionClient;
type Item = { id: string; unit: string; category: InventoryCategory };

/** Lo que se guarda en `InventoryMovement.undo` para poder anular el movimiento. */
export type MovementUndo = { bagsAdded?: string[]; bagsTaken?: BagTake[]; withdrawalBefore?: string | null };

/** Kg que quedan en cada bolsa (peso de la bolsa menos lo ya consumido). */
export async function remainingKgByBag(bags: { id: string; weightKg: number }[], db: Tx | typeof prisma = prisma): Promise<Map<string, number>> {
  if (!bags.length) return new Map();
  const used = await db.foodConsumption.groupBy({
    by: ["bagId"],
    where: { bagId: { in: bags.map((b) => b.id) } },
    _sum: { quantityKg: true },
  });
  const usedMap = new Map(used.map((u) => [u.bagId, u._sum.quantityKg ?? 0]));
  return new Map(bags.map((b) => [b.id, Math.max(0, Math.round((b.weightKg - (usedMap.get(b.id) ?? 0)) * 100) / 100)]));
}

/** Da de alta bolsas numeradas a continuación de las que ya tiene el insumo. */
export async function addBags(
  tx: Tx,
  args: { farmId: string; itemId: string; warehouseId: string | null; count: number; weightKg: number; status?: FoodBagStatus; transferId?: string; notes?: string },
): Promise<string[]> {
  const { count, status = FoodBagStatus.SEALED, ...rest } = args;
  const last = await tx.foodBag.findFirst({ where: { itemId: args.itemId }, orderBy: { bagNumber: "desc" }, select: { bagNumber: true } });
  const from = (last?.bagNumber ?? 0) + 1;
  const rows = await tx.foodBag.createManyAndReturn({
    data: Array.from({ length: count }, (_, i) => ({
      ...rest,
      status,
      bagNumber: from + i,
      ...(status === FoodBagStatus.OPEN ? { openedAt: new Date() } : {}),
    })),
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/**
 * Saca bolsas del almacén tras una salida que ya se descontó del stock.
 * - `exit`: baja o salida; las bolsas quedan vacías.
 * - `count`: conteo o ajuste hacia abajo; solo se tocan las bolsas que el stock ya no respalda.
 * - `transferId`: viajan con la transferencia hasta que se reciban (primero las bolsas, lo suelto al final).
 */
export async function takeBags(
  tx: Tx,
  args: { farmId: string; item: Item; warehouseId: string; moved: number; stockAfter: number; settings: InventorySettings },
  how: { kind: "exit" | "count" } | { kind: "transfer"; transferId: string },
): Promise<BagTake[]> {
  const { farmId, item, warehouseId, moved, stockAfter } = args;
  if (item.category !== InventoryCategory.FOOD || moved <= 0) return [];
  const rows = await tx.foodBag.findMany({
    where: { farmId, itemId: item.id, warehouseId, transferId: null, status: { not: FoodBagStatus.EMPTY } },
    select: { id: true, status: true, bagNumber: true, weightKg: true },
  });
  if (rows.length === 0) return [];
  const left = await remainingKgByBag(rows, tx);
  const bags = rows.map((b) => ({ id: b.id, status: b.status as BagLeft["status"], bagNumber: b.bagNumber, leftKg: left.get(b.id) ?? 0 }));
  const inBags = bags.reduce((s, b) => s + bagStock(item.unit, b.leftKg), 0);
  const unbacked = unbackedBags({ moved, stockAfter, inBags });
  // Si el consumo no descuenta stock, el stock no dice cuánto hay en bolsas: la salida sale directo de ellas.
  const must = args.settings.foodStockMode === "BAGS_ONLY" && how.kind !== "count" ? moved : unbacked;
  const taken = planBagExit(item.unit, bags, { amount: how.kind === "transfer" ? moved : must, must });

  const whole = taken.filter((t) => !t.partial).map((t) => t.id);
  if (whole.length > 0) {
    await tx.foodBag.updateMany({
      where: { id: { in: whole } },
      data: how.kind === "transfer" ? { transferId: how.transferId } : { status: FoodBagStatus.EMPTY, emptyAt: new Date() },
    });
  }
  for (const t of taken.filter((x) => x.partial)) {
    await tx.foodBag.update({ where: { id: t.id }, data: { weightKg: { decrement: t.kg }, status: FoodBagStatus.OPEN, ...(t.status === "SEALED" ? { openedAt: new Date() } : {}) } });
    // Lo que se separó viaja como una bolsa abierta: sin bolsa no se podría registrar su consumo en el destino.
    if (how.kind === "transfer") {
      await addBags(tx, { farmId, itemId: item.id, warehouseId, count: 1, weightKg: t.kg, status: FoodBagStatus.OPEN, transferId: how.transferId });
    }
  }
  return taken;
}

/** Devuelve las bolsas que sacó una salida anulada. */
export async function restoreBags(tx: Tx, taken: BagTake[]) {
  for (const t of taken) {
    await tx.foodBag.updateMany({
      where: { id: t.id },
      data: t.partial ? { weightKg: { increment: t.kg }, status: FoodBagStatus.OPEN, emptyAt: null } : { status: t.status, emptyAt: null },
    });
  }
}

/** Bolsas de una transferencia que llegan a `warehouseId` (el destino, o el origen si se anuló). */
export async function landBags(tx: Tx, transferId: string, itemId: string, warehouseId: string): Promise<number> {
  const res = await tx.foodBag.updateMany({ where: { transferId, itemId }, data: { transferId: null, warehouseId } });
  return res.count;
}
