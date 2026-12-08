import { z } from "zod";
import { BatchOrigin, BatchStatus, BatchWeightTier } from "@greeet/database";
import { BOLIVIA_DEPARTMENTS } from "../../../lib/senasag.js";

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
  /** Lote comprado (origen EXTERNAL): lo pagado por los animales, que entra al costo del lote. */
  purchaseCostBob:   z.number().nonnegative().max(10_000_000).optional(),
  /** Días de cuarentena del lote comprado; sin valor, el parámetro de la granja. */
  quarantineDays:    z.number().int().min(0).max(120).optional(),
  /** Procedencia de un lote comprado (registro de ingreso SENASAG). */
  originFarmName:    z.string().trim().max(150).optional(),
  originSenasagCode: z.string().trim().max(60).optional(),
  originDepartment:  z.enum(BOLIVIA_DEPARTMENTS).optional(),
  entryGmaNumber:    z.string().trim().max(60).optional(),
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
  /** Tamaño de la muestra pesada; si se omite se asume el lote completo. No modifica la cantidad del lote. */
  quantity:    z.number().int().positive().optional(),
  notes:       z.string().max(500).optional(),
  recordedAt:  z.string().datetime({ offset: true }).optional(),
});

export const batchEventSchema = z.object({
  type: z.literal("MORTALITY"),
  count: z.number().int().positive(),
  cause: z.enum(["DISEASE", "CRUSHING", "LOW_WEIGHT", "ACCIDENT", "BIRTH", "UNKNOWN", "OTHER"]).optional(),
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
