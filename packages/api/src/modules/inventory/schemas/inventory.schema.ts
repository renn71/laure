import { z } from "zod";
import { InventoryCategory, MovementType } from "@greeet/database";

export const createItemSchema = z.object({
  name:     z.string().trim().min(1).max(200),
  category: z.nativeEnum(InventoryCategory),
  unit:     z.string().min(1).max(50),
  minStock: z.number().nonnegative().nullable().optional(),
  withdrawalDays: z.number().int().min(0).max(365).nullable().optional(),
  notes:    z.string().max(500).nullable().optional(),
  specs:    z.record(z.unknown()).optional(),
  /** Stock inicial por almacén (se registra como entrada). */
  initialStock: z.array(z.object({
    warehouseId: z.string().min(1),
    quantity:    z.number().positive(),
    unitCostBob: z.number().nonnegative().optional(),
    lotNumber:   z.string().trim().min(1).max(60).optional(),
    expiresAt:   z.string().datetime({ offset: true }).optional(),
  })).max(50).optional(),
});

export const updateItemSchema = createItemSchema.omit({ initialStock: true }).partial().extend({
  /** true: deja de aparecer en listas y avisos; false: vuelve. */
  archived: z.boolean().optional(),
});

export const createMovementSchema = z.object({
  // Las transferencias se registran con POST /warehouses/transfers (necesitan origen y destino).
  type:         z.nativeEnum(MovementType).refine(
    (t) => t !== MovementType.TRANSFER_OUT && t !== MovementType.TRANSFER_IN,
    "Usa /warehouses/transfers",
  ),
  warehouseId:  z.string().optional(), // sin valor: almacén por defecto
  quantity:     z.number().nonnegative(), // ADJUSTMENT admite 0 (conteo en cero)
  animalId:     z.string().optional(),
  batchId:      z.string().optional(),
  unitCostBob:  z.number().nonnegative().optional(),
  diagnosis:    z.string().max(500).optional(),
  notes:        z.string().max(500).optional(),
  recordedAt:   z.string().datetime({ offset: true }).optional(),
  /** Entrada: número y vencimiento del lote recibido. */
  lotNumber:    z.string().trim().min(1).max(60).optional(),
  expiresAt:    z.string().datetime({ offset: true }).optional(),
  /** Salida o tratamiento: lote concreto (sin valor, el que vence primero). */
  lotId:        z.string().optional(),
  bagCount:     z.number().int().positive().optional(),
  weightPerBag: z.number().positive().optional(),
});
