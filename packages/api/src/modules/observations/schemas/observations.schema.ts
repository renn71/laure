import { z } from "zod";
import { ObservationType } from "@greeet/database";

export const createObservationSchema = z.object({
  penId:      z.string().optional(),
  animalId:   z.string().optional(),
  type:       z.nativeEnum(ObservationType),
  notes:      z.string().max(2000).optional(),
  recordedAt: z.string().datetime({ offset: true }).optional(),
});
