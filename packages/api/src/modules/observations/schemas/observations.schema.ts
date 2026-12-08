import { z } from "zod";
import { ObservationType } from "@greeet/database";
import { photoSchema } from "../../../lib/photos.js";

export const createObservationSchema = z.object({
  /** Foto tomada en el momento: viaja con la observación para que funcione sin señal. */
  photo:      photoSchema.optional(),
  penId:      z.string().optional(),
  animalId:   z.string().optional(),
  type:       z.nativeEnum(ObservationType),
  notes:      z.string().max(2000).optional(),
  recordedAt: z.string().datetime({ offset: true }).optional(),
});
