import { z } from "zod";

export const penPatchSchema = z.object({
  status: z.enum(["empty", "occupied", "maintenance"]).optional(),
  notes: z.string().max(500).optional().nullable(),
});
