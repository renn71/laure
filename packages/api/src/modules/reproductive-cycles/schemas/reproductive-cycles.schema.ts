import { z } from "zod";
import { CycleStatus, PregnancyCheckMethod, ReproLossType, ServiceType } from "@greeet/database";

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
  bornMummified:     z.number().int().min(0).optional().nullable(),
  fosteredIn:        z.number().int().min(0).optional().nullable(),
  fosteredOut:       z.number().int().min(0).optional().nullable(),
  preWeaningDeaths:  z.number().int().min(0).optional().nullable(),
  weaningDate:          z.string().datetime({ offset: true }).optional().nullable(),
  weanedCount:          z.number().int().min(0).optional().nullable(),
  avgWeaningWeightKg:   z.number().positive().optional().nullable(),
  notes:             z.string().max(1000).optional().nullable(),
  /** Jaula de reproducción a la que se traslada la madre al registrar el servicio (misma operación). */
  penId:             z.string().optional().nullable(),
  failureType:       z.nativeEnum(ReproLossType).optional().nullable(),
  failureDate:       z.string().datetime({ offset: true }).optional().nullable(),
});

export const addServiceSchema = z.object({
  serviceDate:  z.string().datetime({ offset: true }),
  serviceType:  z.nativeEnum(ServiceType),
  boarAnimalId: z.string().optional().nullable(),
  doseCode:     z.string().max(80).optional().nullable(),
  technician:   z.string().max(120).optional().nullable(),
  notes:        z.string().max(500).optional().nullable(),
  /** Solo en el primer servicio: jaula de reproducción a la que pasa la madre. */
  penId:        z.string().optional().nullable(),
});

export const pregnancyCheckSchema = z.object({
  checkDate: z.string().datetime({ offset: true }),
  method:    z.nativeEnum(PregnancyCheckMethod),
  confirmed: z.boolean(),
  notes:     z.string().max(500).optional().nullable(),
});

/** Lechones muertos durante la lactancia, con la causa (van al registro de mortalidad). */
export const pigletDeathSchema = z.object({
  count:      z.number().int().min(1).max(20),
  cause:      z.enum(["DISEASE", "CRUSHING", "LOW_WEIGHT", "ACCIDENT", "BIRTH", "UNKNOWN", "OTHER"]).default("UNKNOWN"),
  notes:      z.string().max(500).optional(),
  recordedAt: z.string().datetime({ offset: true }).optional(),
});

export const fosterSchema = z.object({
  /** Madre que recibe los lechones (debe estar en lactancia). */
  toAnimalId: z.string().min(1),
  count:      z.number().int().min(1).max(20),
  notes:      z.string().max(500).optional(),
});
