// Estado de cada jaula en la vista 3D: nombre y color (los usan la web y la app).


export type IsoKind = "motherAlive" | "motherGestating" | "motherLactating" | "motherWeanReady" | "motherOther" | "occupied" | "empty" | "maintenance";

export type IsoPenInput = {
  id: string;
  row: number; // 1-based
  col: number; // 1-based
  kind: IsoKind;
  label: string;
  sub: string | null;
  /** Texto del botón de acción del panel (null = solo informativa). */
  action: string | null;
  code: string;
};

export const ISO_STATUS: Record<IsoKind, string> = {
  motherAlive: "Madre sin ciclo",
  motherGestating: "Gestando",
  motherLactating: "Lactando",
  motherWeanReady: "Lista para destetar",
  motherOther: "Madre de baja",
  occupied: "Ocupada",
  empty: "Vacía",
  maintenance: "En mantenimiento",
};

export const ISO_COLOR: Record<IsoKind, string> = {
  motherAlive: "#4ade80",
  motherGestating: "#fbbf24",
  motherLactating: "#60a5fa",
  motherWeanReady: "#c084fc",
  motherOther: "#fb7185",
  occupied: "#60a5fa",
  empty: "#e2e8f0",
  maintenance: "#fcd34d",
};
