import { z } from "zod";
import { InventoryCategory, MovementType } from "@greeet/database";

export const createItemSchema = z.object({
  name:     z.string().min(1).max(200),
  category: z.nativeEnum(InventoryCategory),
  unit:     z.string().min(1).max(50),
  minStock: z.number().nonnegative().optional(),
  notes:    z.string().max(500).optional(),
  specs:    z.record(z.unknown()).optional(),
});

export const updateItemSchema = createItemSchema.partial();

export const createMovementSchema = z.object({
  type:         z.nativeEnum(MovementType),
  quantity:     z.number().positive(),
  animalId:     z.string().optional(),
  batchId:      z.string().optional(),
  unitCostBob:  z.number().nonnegative().optional(),
  diagnosis:    z.string().max(500).optional(),
  notes:        z.string().max(500).optional(),
  recordedAt:   z.string().datetime({ offset: true }).optional(),
  bagCount:     z.number().int().positive().optional(),
  weightPerBag: z.number().positive().optional(),
});
