/** Tono semántico (mismo conjunto que los tonos del sistema de diseño web). */
export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export type SitePlanKind =
  | "ENVIRONMENT"
  | "BARN"
  | "WAREHOUSE"
  | "ENTRANCE"
  | "EXIT"
  | "DOOR"
  | "GATE"
  | "FENCE"
  | "SILO"
  | "TANK"
  | "OFFICE"
  | "LOADING"
  | "ROAD"
  | "MARKER";

export type SitePlanItem = {
  id: string;
  kind: SitePlanKind;
  /** Ambiente / galpón / almacén al que representa; null en entradas, salidas, caminos y marcas. */
  refId?: string | null;
  label: string;
  /** Posición y tamaño en metros (origen arriba a la izquierda). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Altura en la vista 3D (metros). */
  heightM?: number | null;
  notes?: string | null;
  /** Puertas y portones: hacia dónde se abre la hoja. */
  facing?: Side | null;
  /** Puertas y portones: bisagra en el extremo opuesto al predeterminado. */
  flip?: boolean | null;
};

export type Side = "N" | "S" | "E" | "W";

/** Elementos que se pegan solos a una pared al moverlos. */
export const WALL_KINDS: SitePlanKind[] = ["DOOR", "GATE", "ENTRANCE", "EXIT"];

/** Edificios a los que se les agregan puertas y portones. */
export const HOST_KINDS: SitePlanKind[] = ["BARN", "WAREHOUSE", "OFFICE", "LOADING"];

export type SitePlan = {
  version: 1;
  width: number;
  height: number;
  items: SitePlanItem[];
};

export type BarnDoor = { side: "N" | "S" | "E" | "W"; pos: number; kind: "ENTRANCE" | "EXIT" };

export type BarnLayout = {
  /** Pasillo horizontal después de la fila k (1-based). */
  aisleRows: number[];
  /** Pasillo vertical después de la columna k (1-based). */
  aisleCols: number[];
  /** Antesala sanitaria junto a la entrada (opcional). */
  vestibule?: boolean;
  doors: BarnDoor[];
};

export const EMPTY_LAYOUT: BarnLayout = { aisleRows: [], aisleCols: [], doors: [] };

export const DEFAULT_PLAN: SitePlan = { version: 1, width: 120, height: 80, items: [] };

export type KindMeta = {
  label: string;
  plural: string;
  tone: Tone;
  /** Tamaño por defecto al agregar (m). */
  w: number;
  h: number;
  /** Altura 3D por defecto (m). */
  heightM: number;
  /** Capa de dibujo: menor = más al fondo. */
  layer: number;
  /** Se enlaza con un registro existente. */
  linkable: boolean;
};

export const KIND_META: Record<SitePlanKind, KindMeta> = {
  ENVIRONMENT: { label: "Ambiente", plural: "Ambientes", tone: "neutral", w: 40, h: 24, heightM: 0.3, layer: 0, linkable: true },
  ROAD: { label: "Camino", plural: "Caminos", tone: "neutral", w: 40, h: 4, heightM: 0.1, layer: 1, linkable: false },
  BARN: { label: "Galpón", plural: "Galpones", tone: "info", w: 20, h: 10, heightM: 4, layer: 2, linkable: true },
  WAREHOUSE: { label: "Almacén", plural: "Almacenes", tone: "warning", w: 8, h: 6, heightM: 3.5, layer: 2, linkable: true },
  OFFICE: { label: "Oficina", plural: "Oficinas", tone: "success", w: 8, h: 6, heightM: 3, layer: 2, linkable: false },
  SILO: { label: "Silo", plural: "Silos", tone: "accent", w: 4, h: 4, heightM: 8, layer: 2, linkable: false },
  TANK: { label: "Tanque de agua", plural: "Tanques de agua", tone: "info", w: 4, h: 4, heightM: 3.5, layer: 2, linkable: false },
  LOADING: { label: "Embarcadero", plural: "Embarcaderos", tone: "warning", w: 8, h: 4, heightM: 1.2, layer: 2, linkable: false },
  FENCE: { label: "Cerca / pared", plural: "Cercas y paredes", tone: "neutral", w: 20, h: 0.6, heightM: 1.6, layer: 2, linkable: false },
  ENTRANCE: { label: "Entrada", plural: "Entradas", tone: "success", w: 6, h: 2, heightM: 2, layer: 3, linkable: false },
  EXIT: { label: "Salida", plural: "Salidas", tone: "danger", w: 6, h: 2, heightM: 2, layer: 3, linkable: false },
  GATE: { label: "Portón", plural: "Portones", tone: "warning", w: 5, h: 0.8, heightM: 2.2, layer: 3, linkable: false },
  DOOR: { label: "Puerta", plural: "Puertas", tone: "info", w: 1.6, h: 0.6, heightM: 2.1, layer: 3, linkable: false },
  MARKER: { label: "Marca", plural: "Marcas", tone: "accent", w: 3, h: 3, heightM: 1.5, layer: 3, linkable: false },
};

export const KIND_ORDER: SitePlanKind[] = [
  "ENVIRONMENT", "BARN", "WAREHOUSE", "OFFICE", "SILO", "TANK", "LOADING", "FENCE", "ENTRANCE", "EXIT", "GATE", "DOOR", "ROAD", "MARKER",
];

/** Grupos de la paleta del editor (los elementos enlazados con un registro van aparte). */
export const PALETTE_GROUPS: Array<{ title: string; kinds: SitePlanKind[] }> = [
  { title: "Accesos", kinds: ["ENTRANCE", "EXIT", "GATE", "DOOR"] },
  { title: "Estructuras", kinds: ["OFFICE", "SILO", "TANK", "LOADING", "FENCE"] },
  { title: "Terreno", kinds: ["ROAD", "MARKER"] },
];

export function itemHeight(i: SitePlanItem): number {
  return i.heightM ?? KIND_META[i.kind].heightM;
}
