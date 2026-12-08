import { z } from "zod";

export const SITE_PLAN_KINDS = [
  "ENVIRONMENT", "BARN", "WAREHOUSE", "ENTRANCE", "EXIT", "DOOR", "GATE", "FENCE",
  "SILO", "TANK", "OFFICE", "LOADING", "ROAD", "MARKER",
] as const;

const meters = z.number().finite().min(0).max(5000);

export const sitePlanItemSchema = z.object({
  id: z.string().min(1).max(40),
  kind: z.enum(SITE_PLAN_KINDS),
  /** Id del ambiente / galpón / almacén al que representa (null para entradas, salidas, caminos y marcas). */
  refId: z.string().max(40).nullish(),
  label: z.string().max(80).default(""),
  x: meters,
  y: meters,
  w: z.number().finite().min(0.5).max(5000),
  h: z.number().finite().min(0.5).max(5000),
  /** Altura en la vista 3D (metros); si falta se usa la del tipo. */
  heightM: z.number().finite().min(0).max(40).nullish(),
  notes: z.string().max(300).nullish(),
  /** Puertas y portones: lado hacia el que se abre la hoja y bisagra invertida. */
  facing: z.enum(["N", "S", "E", "W"]).nullish(),
  flip: z.boolean().nullish(),
});

export const sitePlanSchema = z.object({
  version: z.literal(1).default(1),
  width: z.number().finite().min(10).max(5000),
  height: z.number().finite().min(10).max(5000),
  items: z.array(sitePlanItemSchema).max(400),
});

export type SitePlan = z.infer<typeof sitePlanSchema>;

/** Distribución interna de un galpón (sobre su cuadrícula filas × columnas). */
export const barnLayoutSchema = z.object({
  /** Pasillo horizontal después de la fila k (1-based). */
  aisleRows: z.array(z.number().int().min(1).max(30)).max(30).default([]),
  /** Pasillo vertical después de la columna k (1-based). */
  aisleCols: z.array(z.number().int().min(1).max(30)).max(30).default([]),
  /** Antesala sanitaria junto a la entrada (opcional). */
  vestibule: z.boolean().default(false),
  doors: z
    .array(
      z.object({
        side: z.enum(["N", "S", "E", "W"]),
        /** Fila (E/W) o columna (N/S) donde está la puerta, 1-based. */
        pos: z.number().int().min(1).max(30),
        kind: z.enum(["ENTRANCE", "EXIT"]),
      }),
    )
    .max(20)
    .default([]),
});

export type BarnLayout = z.infer<typeof barnLayoutSchema>;
