import { z } from "zod";
import { newPasswordSchema } from "../../../core/password.js";
import { MODULE_KEYS } from "../../../core/modules.js";
import { createUserSchema, patchUserSchema } from "../../farms/schemas/farms.schema.js";

export const createFarmSchema = z.object({
  name: z.string().min(1),
  city: z.string().optional(),
  country: z.string().optional(),
  /** Módulos contratados. Si se omite se usan los del plan elegido o, sin plan, los habilitados por defecto del catálogo. */
  modules: z.array(z.enum(MODULE_KEYS as [string, ...string[]])).optional(),
  planId: z.string().optional(),
  startTrial: z.boolean().optional(),
  admin: z.object({
    email: z.string().email(),
    password: newPasswordSchema,
    firstName: z.string().min(1),
    lastName: z.string().min(1),
  }),
});

export const createFarmUserSchema = createUserSchema;
export const patchFarmUserSchema = patchUserSchema;
