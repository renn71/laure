import { z } from "zod";
import { CycleStatus, ServiceType } from "@greeet/database";

export const createCycleSchema = z.object({
  notes: z.string().max(1000).optional(),
});

export const patchCycleSchema = z.object({
  status:            z.nativeEnum(CycleStatus).optional(),
  serviceDate:       z.string().datetime({ offset: true }).optional().nullable(),
  serviceType:       z.nativeEnum(ServiceType).optional().nullable(),
  boarAnimalId:      z.string().optional().nullable(),
  actualFarrowDate:  z.string().datetime({ offset: true }).optional().nullable(),
  bornAlive:         z.number().int().min(0).optional().nullable(),
  bornDead:          z.number().int().min(0).optional().nullable(),
  avgBirthWeightKg:  z.number().positive().optional().nullable(),
  weaningDate:          z.string().datetime({ offset: true }).optional().nullable(),
  weanedCount:          z.number().int().min(0).optional().nullable(),
  avgWeaningWeightKg:   z.number().positive().optional().nullable(),
  notes:             z.string().max(1000).optional().nullable(),
});
