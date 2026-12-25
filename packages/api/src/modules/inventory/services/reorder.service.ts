import { prisma, MovementType, PurchaseStatus } from "@greeet/database";
import { inTransitStock } from "../../warehouses/services/stock.service.js";
import { reorderAdvice } from "../../../lib/reorder.js";

/** Consumo = salidas y tratamientos (no cuenta transferencias, bajas ni ajustes). */
export async function getReorderList(farmId: string) {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [transit, items, used, ordered] = await Promise.all([
    inTransitStock(farmId),
    prisma.inventoryItem.findMany({ where: { farmId, archivedAt: null }, select: { id: true, name: true, unit: true, category: true, stock: true, minStock: true } }),
    prisma.inventoryMovement.groupBy({
      by: ["itemId"],
      where: {
        farmId,
        voidedAt: null,
        recordedAt: { gte: since },
        type: { in: [MovementType.EXIT, MovementType.ANIMAL_TREATMENT, MovementType.BATCH_TREATMENT] },
        OR: [{ notes: null }, { NOT: { notes: { startsWith: "Anulación de compra" } } }],
      },
      _sum: { quantity: true },
    }),
    prisma.purchaseLine.groupBy({
      by: ["itemId"],
      where: { itemId: { not: null }, purchase: { farmId, status: PurchaseStatus.DRAFT } },
      _sum: { quantity: true },
    }),
  ]);
  const usedBy = new Map(used.map((u) => [u.itemId, u._sum.quantity ?? 0]));
  const orderedBy = new Map(ordered.map((o) => [o.itemId, o._sum.quantity ?? 0]));

  return items
    .map((i) => {
      const used30d = usedBy.get(i.id) ?? 0;
      // Lo que viaja entre almacenes ya está comprado.
      const onOrder = (orderedBy.get(i.id) ?? 0) + (transit.byItem.get(i.id) ?? 0);
      return { ...i, used30d, onOrder, ...reorderAdvice({ ...i, used30d, onOrder }) };
    })
    .filter((i) => i.suggested > 0)
    .sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity) || a.name.localeCompare(b.name));
}
