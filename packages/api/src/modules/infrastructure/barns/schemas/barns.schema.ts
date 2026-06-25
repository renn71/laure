import { z } from "zod";

export const barnSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().max(100).optional(),
  environmentId: z.string().min(1),
  rows: z.number().int().min(1).max(30),
  cols: z.number().int().min(1).max(30),
  notes: z.string().max(500).optional(),
});
