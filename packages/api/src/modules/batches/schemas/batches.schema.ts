import { z } from "zod";
import { BatchOrigin, BatchStatus, BatchWeightTier } from "@greeet/database";

export const createBatchSchema = z.object({
  code:              z.string().min(1).max(50),
  environmentId:     z.string().min(1),
  penId:             z.string().optional(),
  origin:            z.nativeEnum(BatchOrigin),
  initialQuantity:   z.number().int().positive(),
  avgEntryWeightKg:  z.number().positive().optional(),
  entryDate:         z.string().datetime({ offset: true }).optional(),
  motherAnimalId:    z.string().optional(),
  sourceBatchId:     z.string().optional(),
  notes:             z.string().max(1000).optional(),
});

export const weaningSchema = z.object({
  code:             z.string().min(1).max(50),
  environmentId:    z.string().min(1),
  penId:            z.string().optional(),
  quantity:         z.number().int().positive(),
  avgWeightKg:      z.number().positive().optional(),
  weightTier:       z.nativeEnum(BatchWeightTier),
  weaningDate:      z.string().datetime({ offset: true }).optional(),
  cycleId:          z.string().optional(),
  motherAnimalId:   z.string().optional(),
  notes:            z.string().max(1000).optional(),
});

export const patchBatchSchema = z.object({
  penId:               z.string().nullable().optional(),
  currentQuantity:     z.number().int().nonnegative().optional(),
  avgCurrentWeightKg:  z.number().positive().nullable().optional(),
  notes:               z.string().max(1000).nullable().optional(),
});

export const transferBatchSchema = z.object({
  environmentId:   z.string().min(1),
  penId:           z.string().optional(),
  newCode:         z.string().min(1).max(50).optional(),
  notes:           z.string().max(1000).optional(),
});

export const closeBatchSchema = z.object({
  status: z.enum(["TRANSFERRED", "SOLD", "CLOSED"]),
  notes:  z.string().max(500).optional(),
});

export const addBatchWeightSchema = z.object({
  avgWeightKg: z.number().positive(),
  quantity:    z.number().int().positive(),
  notes:       z.string().max(500).optional(),
  recordedAt:  z.string().datetime({ offset: true }).optional(),
});

export const batchEventSchema = z.object({
  type: z.literal("MORTALITY"),
  count: z.number().int().positive(),
  notes: z.string().max(500).optional(),
  recordedAt: z.string().datetime({ offset: true }).optional(),
});

export const splitBatchSchema = z.object({
  quantity:        z.number().int().positive(),
  newCode:         z.string().min(1).max(50).optional(),
  environmentId:   z.string().optional(),
  penId:           z.string().optional(),
  avgWeightKg:     z.number().positive().optional(),
  notes:           z.string().max(1000).optional(),
});

export const listBatchesQuerySchema = z.object({
  status:          z.nativeEnum(BatchStatus).optional(),
  environmentId:   z.string().optional(),
  environmentType: z.string().optional(),
  penId:           z.string().optional(),
  origin:          z.nativeEnum(BatchOrigin).optional(),
  search:          z.string().optional(),
});
