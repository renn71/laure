import { z } from "zod";
import { AnimalType } from "@greeet/database";

export const createAnimalSchema = z.object({
  earTag:    z.string().min(1).max(50),
  type:      z.nativeEnum(AnimalType),
  penId:     z.string().optional(),
  breed:     z.string().max(100).optional(),
  birthDate: z.string().datetime({ offset: true }).optional(),
  weight:    z.number().positive().optional(),
  notes:     z.string().max(1000).optional(),
  line:      z.string().max(100).optional(),
  sireId:    z.string().optional(),
  damId:     z.string().optional(),
  /** Reproductor comprado: fecha de ingreso y costo (inversión, no gasto del mes). */
  origin:          z.enum(["BORN", "PURCHASED"]).optional(),
  entryDate:       z.string().datetime({ offset: true }).optional(),
  purchaseCostBob: z.number().nonnegative().optional(),
  /** Procedencia del animal comprado y guía con la que ingresó (registro SENASAG). */
  originFarmName:  z.string().trim().max(150).optional(),
  entryGmaNumber:  z.string().trim().max(60).optional(),
});

export const importAnimalsSchema = z.object({
  csv: z.string().min(1).max(500_000),
  dryRun: z.boolean().default(true),
});

export const patchAnimalSchema = z.object({
  breed:     z.string().max(100).optional().nullable(),
  birthDate: z.string().datetime({ offset: true }).optional().nullable(),
  weight:    z.number().positive().optional().nullable(),
  notes:     z.string().max(1000).optional().nullable(),
  line:      z.string().max(100).optional().nullable(),
  sireId:    z.string().optional().nullable(),
  damId:     z.string().optional().nullable(),
});

export const MORTALITY_CAUSES = ["DISEASE", "CRUSHING", "LOW_WEIGHT", "ACCIDENT", "BIRTH", "UNKNOWN", "OTHER"] as const;

export const statusTransitionSchema = z.object({
  // La venta de un reproductor va por /sell (registra el ingreso); aquí solo muerte o descarte.
  status: z.enum(["DEAD", "DISCARDED"]),
  cause:  z.enum(MORTALITY_CAUSES).optional(),
  notes:  z.string().max(500).optional(),
  exitDate: z.string().datetime({ offset: true }).optional(),
});

export const sellAnimalSchema = z.object({
  soldAt:        z.string().datetime({ offset: true }),
  amountBob:     z.number().positive().max(1_000_000),
  weightKg:      z.number().positive().max(600).optional(),
  customerId:    z.string().optional(),
  /** Si se cobró en el momento: cuenta de caja donde entra el dinero. */
  paid:          z.boolean().default(true),
  cashAccountId: z.string().optional(),
  paymentMethod: z.enum(["CASH", "TRANSFER", "CHECK", "DEPOSIT", "OTHER"]).optional(),
  notes:         z.string().max(500).optional(),
});

export const moveAnimalSchema = z.object({
  penId: z.string().nullable(),
  notes: z.string().max(500).optional(),
});
