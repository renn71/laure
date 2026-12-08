import { z } from "zod";
import { EnvironmentType } from "@greeet/database";

export const envSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().max(100).optional(),
  type: z.nativeEnum(EnvironmentType),
  notes: z.string().max(500).optional(),
});
