import { z } from "zod";
import { FarmRole } from "@greeet/database";

const roleSchema = z.nativeEnum(FarmRole);

export const createFarmSchema = z.object({
  name: z.string().min(1),
  city: z.string().optional(),
  country: z.string().optional(),
  admin: z.object({
    email: z.string().email(),
    password: z.string().min(6),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
  }),
});

export const createFarmUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: roleSchema,
});

export const patchFarmUserSchema = z.object({
  role: roleSchema.optional(),
  isActive: z.boolean().optional(),
});
