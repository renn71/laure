import { z } from "zod";

export const envSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().max(100).optional(),
  type: z.enum(["REPRODUCTION", "QUARANTINE", "MATERNITY", "NURSERY", "REARING", "FINISHING", "OTHER"]),
  notes: z.string().max(500).optional(),
});
