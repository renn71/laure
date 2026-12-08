import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

export const patchProfileSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
});

export const activeFarmSchema = z.object({
  farmId: z.string().min(1),
});

/** Contraseña nueva: mínimo 8 caracteres y distinta de la actual. */
export const passwordSchema = z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(128);

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1), newPassword: passwordSchema })
  .refine((v) => v.currentPassword !== v.newPassword, { message: "La contraseña nueva debe ser distinta", path: ["newPassword"] });
