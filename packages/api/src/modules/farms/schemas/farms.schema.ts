import { z } from "zod";
import { FarmRole } from "@greeet/database";

export const roleSchema = z.nativeEnum(FarmRole);

/** `roleIds` (uno o varios roles de la granja); `role` (enum antiguo) se acepta por compatibilidad. */
export const createUserSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(128),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    roleIds: z.array(z.string()).optional(),
    role: roleSchema.optional(),
  })
  .refine((v) => (v.roleIds && v.roleIds.length > 0) || v.role, { message: "Asigna al menos un rol", path: ["roleIds"] });

export const patchUserSchema = z.object({
  roleIds: z.array(z.string()).optional(),
  role: roleSchema.optional(),
  isActive: z.boolean().optional(),
});
