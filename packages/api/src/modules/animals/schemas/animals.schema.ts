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
});

export const patchAnimalSchema = z.object({
  breed:     z.string().max(100).optional().nullable(),
  birthDate: z.string().datetime({ offset: true }).optional().nullable(),
  weight:    z.number().positive().optional().nullable(),
  notes:     z.string().max(1000).optional().nullable(),
});

export const statusTransitionSchema = z.object({
  status: z.enum(["DEAD", "SOLD", "DISCARDED"]),
  notes:  z.string().max(500).optional(),
});

export const moveAnimalSchema = z.object({
  penId: z.string().nullable(),
  notes: z.string().max(500).optional(),
});
