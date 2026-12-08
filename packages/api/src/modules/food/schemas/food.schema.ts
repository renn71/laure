import { z } from "zod";
import { FoodBagStatus } from "@greeet/database";

export const listBagsQuerySchema = z.object({
  status: z.nativeEnum(FoodBagStatus).optional(),
  itemId: z.string().optional(),
  warehouseId: z.string().optional(),
});

export const updateBagSchema = z.object({
  status:      z.nativeEnum(FoodBagStatus).optional(),
  notes:       z.string().max(500).optional(),
  warehouseId: z.string().optional(), // mover la bolsa a otro almacén
});

export const addConsumptionSchema = z.object({
  quantityKg: z.number().positive(),
  penId:      z.string().optional(),
  batchId:    z.string().optional(),
  notes:      z.string().max(500).optional(),
  recordedAt: z.string().datetime({ offset: true }).optional(),
});

export const listConsumptionsQuerySchema = z.object({
  bagId: z.string().optional(),
  penId: z.string().optional(),
  date:  z.string().date().optional(), // YYYY-MM-DD, filters recordedAt to that UTC day
});
