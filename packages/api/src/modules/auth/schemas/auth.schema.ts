import { z } from "zod";
import { newPasswordSchema } from "../../../core/password.js";

export const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

export const patchProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
});

export const activeFarmSchema = z.object({
  farmId: z.string().min(1),
});

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1).max(128), newPassword: newPasswordSchema })
  .refine((v) => v.currentPassword !== v.newPassword, { message: "La contraseña nueva debe ser distinta", path: ["newPassword"] });
