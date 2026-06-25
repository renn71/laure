import { z } from "zod";

export const createWeightSchema = z.object({
  weight:     z.number().positive(),
  notes:      z.string().max(500).optional(),
  recordedAt: z.string().datetime({ offset: true }).optional(),
});
