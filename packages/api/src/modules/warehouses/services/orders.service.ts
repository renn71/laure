import { prisma, PurchaseStatus } from "@greeet/database";
import type { z } from "zod";
import type { receiveOrderSchema } from "../schemas/warehouses.schema.js";
import { receivePurchaseSchema } from "../../finance/schemas/finance.schema.js";
import { receivePurchase } from "../../finance/services/purchases.service.js";
import { resolveUserWarehouse } from "./access.service.js";

/** Pedidos de compra que todavía no llegaron, tal como los necesita el almacén: qué y cuánto, sin precios. */
export async function listPendingOrders(farmId: string) {
  return prisma.purchase.findMany({
    where: { farmId, status: PurchaseStatus.DRAFT, appliesToStock: true },
    select: {
      id: true,
      purchasedAt: true,
      notes: true,
      supplier: { select: { id: true, name: true } },
      warehouse: { select: { id: true, name: true } },
      lines: { select: { id: true, itemId: true, description: true, quantity: true, unit: true, bagWeightKg: true, item: { select: { name: true, unit: true, category: true } } } },
    },
    orderBy: { purchasedAt: "asc" },
    take: 100,
  });
}

/** El almacén confirma lo que llegó. El costo es el del pedido y el pago queda para Finanzas. */
export async function receiveOrder(farmId: string, id: string, body: z.infer<typeof receiveOrderSchema>, userId: string) {
  const order = await prisma.purchase.findFirst({ where: { id, farmId }, select: { warehouseId: true } });
  const warehouse = await resolveUserWarehouse(prisma, farmId, userId, body.warehouseId ?? order?.warehouseId);
  const received = await receivePurchase(farmId, id, receivePurchaseSchema.parse({ warehouseId: warehouse.id, lines: body.lines }), userId, { payLater: true });
  return { id: received.id, warehouse: { id: warehouse.id, name: warehouse.name } };
}
