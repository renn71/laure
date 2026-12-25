import { z } from "zod";
import { InventoryCategory, MovementType, TransferStatus } from "@greeet/database";
import { INVENTORY_SETTING_KEYS, partialInventorySettingsSchema, type InventorySettingKey } from "../lib/settings.js";

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable();

export const createWarehouseSchema = z.object({
  name:          z.string().trim().min(1).max(120),
  code:          optionalText(30),
  description:   optionalText(500),
  location:      optionalText(200),
  responsibleId: z.string().optional().nullable(),
  isDefault:     z.boolean().optional(),
  /** Usuarios asignados (reemplaza la lista completa). */
  memberIds:     z.array(z.string()).max(200).optional(),
});

export const updateWarehouseSchema = createWarehouseSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const updateWarehouseStockSchema = z.object({
  minStock: z.number().nonnegative().nullable(),
});

export const createTransferSchema = z.object({
  fromWarehouseId: z.string().min(1),
  toWarehouseId:   z.string().min(1),
  lines: z.array(z.object({
    itemId:   z.string().min(1),
    quantity: z.number().positive(),
  })).min(1).max(100),
  notes:      z.string().max(500).optional(),
  recordedAt: z.string().datetime({ offset: true }).optional(),
});

/** Lo que llegó de cada insumo, si no llegó todo. Sin líneas: llegó completa. */
export const receiveTransferSchema = z.object({
  lines: z.array(z.object({ itemId: z.string().min(1), quantity: z.number().nonnegative() })).max(100).optional(),
});

export const voidMovementSchema = z.object({ reason: z.string().trim().max(200).optional() });

/** Recepción de un pedido desde el almacén: cantidades y envases, sin precios ni pagos. */
export const receiveOrderSchema = z.object({
  warehouseId: z.string().optional(),
  lines: z.array(z.object({
    id:        z.string().min(1),
    quantity:  z.number().positive().optional(),
    lotNumber: z.string().trim().min(1).max(60).optional(),
    expiresAt: z.string().datetime({ offset: true }).optional(),
  })).max(200).default([]),
});

export const listTransfersQuerySchema = z.object({
  status:      z.nativeEnum(TransferStatus).optional(),
  warehouseId: z.string().optional(),
  limit:       z.coerce.number().int().positive().max(500).optional(),
});

export const listMovementsQuerySchema = z.object({
  warehouseId: z.string().optional(),
  itemId:      z.string().optional(),
  type:        z.nativeEnum(MovementType).optional(),
  from:        z.string().date().optional(), // YYYY-MM-DD
  to:          z.string().date().optional(),
  page:        z.coerce.number().int().positive().optional(),
  pageSize:    z.coerce.number().int().positive().max(200).optional(),
});

export const createCountSchema = z.object({
  warehouseId: z.string().min(1),
  category:    z.nativeEnum(InventoryCategory).optional(),
  /** true: incluye todos los insumos de la granja, aunque el almacén nunca los haya tenido. */
  includeAll:  z.boolean().optional(),
  notes:       z.string().max(500).optional(),
});

export const updateCountLinesSchema = z.object({
  lines: z.array(z.object({
    itemId:          z.string().min(1),
    countedQuantity: z.number().nonnegative().nullable(),
  })).max(2000),
  notes: z.string().max(500).optional().nullable(),
});

export const tenantSettingsSchema = partialInventorySettingsSchema;

export const adminSettingsSchema = z.object({
  settings: partialInventorySettingsSchema.optional(),
  locks:    z.array(z.enum(INVENTORY_SETTING_KEYS as [InventorySettingKey, ...InventorySettingKey[]])).optional(),
});
