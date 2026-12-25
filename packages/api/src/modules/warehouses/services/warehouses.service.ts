import { prisma, FoodBagStatus, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type {
  createWarehouseSchema,
  updateWarehouseSchema,
  updateWarehouseStockSchema,
} from "../schemas/warehouses.schema.js";
import { getDefaultWarehouse } from "./stock.service.js";

const personSelect = { select: { id: true, firstName: true, lastName: true } } as const;
const warehouseInclude = {
  responsible: personSelect,
  members: { select: { user: personSelect }, orderBy: { user: { firstName: "asc" as const } } },
} as const;

type WarehouseWithMembers = Prisma.WarehouseGetPayload<{ include: typeof warehouseInclude }>;

function toDto(w: WarehouseWithMembers) {
  const { members, ...rest } = w;
  return { ...rest, members: members.map((m) => m.user) };
}

async function assertMembers(farmId: string, userIds: (string | null | undefined)[]) {
  const ids = [...new Set(userIds.filter((x): x is string => !!x))];
  if (ids.length === 0) return;
  const count = await prisma.farmMembership.count({ where: { farmId, userId: { in: ids }, isActive: true } });
  if (count !== ids.length) throw new AppError(400, "Algún usuario no es miembro activo de la granja", "USER_NOT_MEMBER");
}

function uniqueNameError(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    throw new AppError(409, "Ya existe un almacén con ese nombre", "WAREHOUSE_NAME_TAKEN");
  }
  throw e;
}

async function setMembers(tx: Prisma.TransactionClient, farmId: string, warehouseId: string, userIds: string[]) {
  await tx.warehouseMember.deleteMany({ where: { warehouseId, userId: { notIn: userIds } } });
  for (const userId of userIds) {
    await tx.warehouseMember.upsert({
      where: { warehouseId_userId: { warehouseId, userId } },
      create: { farmId, warehouseId, userId },
      update: {},
    });
  }
}

// ── Almacenes ─────────────────────────────────────────────────────────────────

/** Almacenes con resumen de existencias (insumos con stock y bajo mínimo propio). */
export async function listWarehouses(farmId: string, includeInactive = true) {
  await getDefaultWarehouse(prisma, farmId); // garantiza que la granja tenga al menos uno

  const warehouses = await prisma.warehouse.findMany({
    where: { farmId, ...(includeInactive ? {} : { isActive: true }) },
    include: warehouseInclude,
    orderBy: [{ isDefault: "desc" }, { isActive: "desc" }, { name: "asc" }],
  });
  const stocks = await prisma.warehouseStock.findMany({
    where: { farmId },
    select: { warehouseId: true, quantity: true, minStock: true },
  });

  return warehouses.map((w) => {
    const own = stocks.filter((s) => s.warehouseId === w.id);
    return {
      ...toDto(w),
      itemCount: own.filter((s) => s.quantity > 0).length,
      lowStockCount: own.filter((s) => s.minStock != null && s.quantity <= s.minStock).length,
    };
  });
}

/** Detalle del almacén con el stock de cada insumo. */
export async function getWarehouse(farmId: string, id: string) {
  const warehouse = await prisma.warehouse.findFirst({ where: { id, farmId }, include: warehouseInclude });
  if (!warehouse) throw new AppError(404, "Almacén no encontrado", "WAREHOUSE_NOT_FOUND");

  const stocks = await prisma.warehouseStock.findMany({
    where: { warehouseId: id, item: { archivedAt: null } },
    include: { item: { select: { id: true, name: true, category: true, unit: true, minStock: true } } },
    orderBy: { item: { name: "asc" } },
  });
  const bagCounts = await prisma.foodBag.groupBy({
    by: ["status"],
    where: { warehouseId: id, transferId: null, status: { not: FoodBagStatus.EMPTY } },
    _count: { _all: true },
  });

  return {
    ...toDto(warehouse),
    stocks,
    foodBags: Object.fromEntries(bagCounts.map((b) => [b.status, b._count._all])),
  };
}

export async function createWarehouse(farmId: string, body: z.infer<typeof createWarehouseSchema>) {
  await assertMembers(farmId, [body.responsibleId, ...(body.memberIds ?? [])]);
  const hasDefault = await prisma.warehouse.count({ where: { farmId, isDefault: true } });
  const makeDefault = body.isDefault === true || hasDefault === 0;

  try {
    const created = await prisma.$transaction(async (tx) => {
      if (makeDefault) await tx.warehouse.updateMany({ where: { farmId, isDefault: true }, data: { isDefault: false } });
      const w = await tx.warehouse.create({
        data: {
          farmId,
          name: body.name,
          code: body.code || null,
          description: body.description || null,
          location: body.location || null,
          responsibleId: body.responsibleId || null,
          isDefault: makeDefault,
        },
      });
      if (body.memberIds) await setMembers(tx, farmId, w.id, body.memberIds);
      return tx.warehouse.findUniqueOrThrow({ where: { id: w.id }, include: warehouseInclude });
    });
    return toDto(created);
  } catch (e) {
    uniqueNameError(e);
  }
}

export async function updateWarehouse(farmId: string, id: string, body: z.infer<typeof updateWarehouseSchema>) {
  const existing = await prisma.warehouse.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Almacén no encontrado", "WAREHOUSE_NOT_FOUND");
  await assertMembers(farmId, [body.responsibleId, ...(body.memberIds ?? [])]);

  if (body.isActive === false) {
    if (existing.isDefault) throw new AppError(400, "No se puede desactivar el almacén por defecto", "WAREHOUSE_IS_DEFAULT");
    const withStock = await prisma.warehouseStock.count({ where: { warehouseId: id, quantity: { not: 0 } } });
    if (withStock > 0) {
      throw new AppError(409, "El almacén todavía tiene stock; transfiérelo antes de desactivarlo", "WAREHOUSE_HAS_STOCK");
    }
    const inTransit = await prisma.inventoryTransfer.count({
      where: { status: "IN_TRANSIT", OR: [{ fromWarehouseId: id }, { toWarehouseId: id }] },
    });
    if (inTransit > 0) throw new AppError(409, "Hay transferencias en tránsito con este almacén", "WAREHOUSE_HAS_TRANSFERS");
  }
  if (body.isDefault === false && existing.isDefault) {
    throw new AppError(400, "Marca otro almacén como predeterminado en su lugar", "WAREHOUSE_IS_DEFAULT");
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      if (body.isDefault === true && !existing.isDefault) {
        if (body.isActive === false || !existing.isActive) {
          throw new AppError(400, "Un almacén inactivo no puede ser el predeterminado", "WAREHOUSE_INACTIVE");
        }
        await tx.warehouse.updateMany({ where: { farmId, isDefault: true }, data: { isDefault: false } });
      }
      await tx.warehouse.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.code !== undefined ? { code: body.code || null } : {}),
          ...(body.description !== undefined ? { description: body.description || null } : {}),
          ...(body.location !== undefined ? { location: body.location || null } : {}),
          ...(body.responsibleId !== undefined ? { responsibleId: body.responsibleId || null } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
          ...(body.isDefault === true ? { isDefault: true } : {}),
        },
      });
      if (body.memberIds) await setMembers(tx, farmId, id, body.memberIds);
      return tx.warehouse.findUniqueOrThrow({ where: { id }, include: warehouseInclude });
    });
    return toDto(updated);
  } catch (e) {
    uniqueNameError(e);
  }
}

/** Borra el almacén si nunca se usó; si tiene historial, lo desactiva (requiere stock en cero). */
export async function deleteWarehouse(farmId: string, id: string) {
  const existing = await prisma.warehouse.findFirst({
    where: { id, farmId },
    include: {
      _count: {
        select: { movements: true, incomingTransfers: true, foodBags: true, purchases: true, transfersOut: true, transfersIn: true, counts: true },
      },
    },
  });
  if (!existing) throw new AppError(404, "Almacén no encontrado", "WAREHOUSE_NOT_FOUND");
  if (existing.isDefault) throw new AppError(400, "No se puede eliminar el almacén por defecto", "WAREHOUSE_IS_DEFAULT");

  const withStock = await prisma.warehouseStock.count({ where: { warehouseId: id, quantity: { not: 0 } } });
  if (withStock > 0) {
    throw new AppError(409, "El almacén todavía tiene stock; transfiérelo antes de eliminarlo", "WAREHOUSE_HAS_STOCK");
  }

  const used = Object.values(existing._count).some((n) => n > 0);
  if (used) {
    await updateWarehouse(farmId, id, { isActive: false });
    return { deleted: false, deactivated: true };
  }
  await prisma.warehouse.delete({ where: { id } });
  return { deleted: true, deactivated: false };
}

/** Mínimo de stock propio de un insumo en este almacén (para alertas por almacén). */
export async function updateWarehouseStock(
  farmId: string,
  warehouseId: string,
  itemId: string,
  body: z.infer<typeof updateWarehouseStockSchema>,
) {
  const warehouse = await prisma.warehouse.findFirst({ where: { id: warehouseId, farmId } });
  if (!warehouse) throw new AppError(404, "Almacén no encontrado", "WAREHOUSE_NOT_FOUND");
  const item = await prisma.inventoryItem.findFirst({ where: { id: itemId, farmId } });
  if (!item) throw new AppError(404, "Insumo no encontrado", "ITEM_NOT_FOUND");

  return prisma.warehouseStock.upsert({
    where: { warehouseId_itemId: { warehouseId, itemId } },
    create: { farmId, warehouseId, itemId, quantity: 0, minStock: body.minStock },
    update: { minStock: body.minStock },
  });
}
