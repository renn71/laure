import { prisma, Prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { getFarmAccess } from "../../../core/access.js";
import { getInventorySettings } from "./settings.service.js";
import { getDefaultWarehouse } from "./stock.service.js";
import type { InventorySettings } from "../lib/settings.js";

type Db = Prisma.TransactionClient | typeof prisma;

/** Almacenes activos asignados al usuario en la granja (por nombre). */
export async function assignedWarehouseIds(db: Db, farmId: string, userId: string): Promise<string[]> {
  const rows = await db.warehouseMember.findMany({
    where: { farmId, userId, warehouse: { isActive: true } },
    select: { warehouseId: true },
    orderBy: { warehouse: { name: "asc" } },
  });
  return rows.map((r) => r.warehouseId);
}

/** ¿Puede este usuario saltarse la restricción por almacén? Solo los roles administradores. */
export async function canBypassWarehouseRestriction(userId: string, farmId: string): Promise<boolean> {
  const access = await getFarmAccess(userId, farmId);
  return !!access?.isAdmin;
}

/**
 * Almacenes que el usuario puede usar para mover stock. `null` = todos (sin restricción o es administrador).
 */
export async function allowedWarehouseIds(
  db: Db,
  farmId: string,
  userId: string,
  settings?: InventorySettings,
): Promise<string[] | null> {
  const s = settings ?? (await getInventorySettings(farmId));
  if (!s.restrictToAssignedWarehouses) return null;
  if (await canBypassWarehouseRestriction(userId, farmId)) return null;
  return assignedWarehouseIds(db, farmId, userId);
}

/** Lanza 403 si la granja restringe por almacén y el usuario no tiene asignado este almacén. */
export async function assertWarehouseAllowed(db: Db, farmId: string, userId: string, warehouseId: string, settings?: InventorySettings) {
  const allowed = await allowedWarehouseIds(db, farmId, userId, settings);
  if (allowed && !allowed.includes(warehouseId)) {
    const wh = await db.warehouse.findUnique({ where: { id: warehouseId }, select: { name: true } });
    throw new AppError(403, `No tienes asignado el almacén "${wh?.name ?? warehouseId}"`, "WAREHOUSE_NOT_ASSIGNED");
  }
}

/**
 * Almacén del que sale/entra un movimiento registrado por un usuario (web o app):
 * - Con `requestedId` explícito: se valida que exista, esté activo y el usuario pueda usarlo.
 * - Sin él, según `mobileWarehouseMode`: DEFAULT → el principal; ASSIGNED/CHOOSE → el primero asignado al
 *   usuario (o el principal si no tiene). Con restricción activa y sin almacenes asignados, se rechaza.
 */
export async function resolveUserWarehouse(
  db: Db,
  farmId: string,
  userId: string,
  requestedId?: string | null,
  settings?: InventorySettings,
) {
  const s = settings ?? (await getInventorySettings(farmId));
  const allowed = await allowedWarehouseIds(db, farmId, userId, s);

  if (requestedId) {
    const warehouse = await db.warehouse.findFirst({ where: { id: requestedId, farmId } });
    if (!warehouse) throw new AppError(404, "Almacén no encontrado", "WAREHOUSE_NOT_FOUND");
    if (!warehouse.isActive) throw new AppError(400, `El almacén "${warehouse.name}" está inactivo`, "WAREHOUSE_INACTIVE");
    if (allowed && !allowed.includes(warehouse.id)) {
      throw new AppError(403, `No tienes asignado el almacén "${warehouse.name}"`, "WAREHOUSE_NOT_ASSIGNED");
    }
    return warehouse;
  }

  if (s.mobileWarehouseMode !== "DEFAULT" || allowed) {
    const assigned = allowed ?? (await assignedWarehouseIds(db, farmId, userId));
    if (assigned.length > 0) {
      const warehouse = await db.warehouse.findUnique({ where: { id: assigned[0] } });
      if (warehouse) return warehouse;
    }
    if (allowed) throw new AppError(403, "No tienes almacenes asignados; pide a un administrador que te asigne uno", "NO_WAREHOUSE_ASSIGNED");
  }
  return getDefaultWarehouse(db, farmId);
}

/** Contexto de inventario para el cliente (web y app): modo, almacenes utilizables y cuál usar por defecto. */
export async function inventoryContext(farmId: string, userId: string) {
  const settings = await getInventorySettings(farmId);
  const defaultWarehouse = await getDefaultWarehouse(prisma, farmId);
  const assigned = await assignedWarehouseIds(prisma, farmId, userId);
  const allowed = await allowedWarehouseIds(prisma, farmId, userId, settings);

  const warehouses = await prisma.warehouse.findMany({
    where: { farmId, isActive: true, ...(allowed ? { id: { in: allowed } } : {}) },
    select: { id: true, name: true, code: true, isDefault: true },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });

  let preferredWarehouseId: string | null = defaultWarehouse.id;
  if (settings.mobileWarehouseMode !== "DEFAULT" || allowed) {
    preferredWarehouseId = assigned.find((id) => warehouses.some((w) => w.id === id)) ?? (allowed ? null : defaultWarehouse.id);
  }

  return {
    settings,
    warehouses,
    assignedWarehouseIds: assigned,
    defaultWarehouseId: defaultWarehouse.id,
    preferredWarehouseId,
    restricted: !!allowed,
    /** La app muestra selector de almacén solo en modo CHOOSE con más de una opción. */
    canChooseWarehouse: settings.mobileWarehouseMode === "CHOOSE" && warehouses.length > 1,
  };
}
