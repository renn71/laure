import { z } from "zod";
import { FarmRole } from "@greeet/database";

export const roleSchema = z.nativeEnum(FarmRole);

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: roleSchema,
});

export const patchUserSchema = z.object({
  role: roleSchema.optional(),
  isActive: z.boolean().optional(),
});
