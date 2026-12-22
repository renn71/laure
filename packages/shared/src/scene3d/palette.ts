/** Colores de la escena 3D (día y noche). Vivos a propósito: es una granja, no un plano técnico. */
export type ScenePalette = {
  skyTop: string;
  skyLow: string;
  fog: string;
  grass: string;
  grassAlt: string;
  lawn: string;
  hill: string;
  dirt: string;
  dirtDark: string;
  yard: string;
  leaf: string[];
  trunk: string;
  concrete: string;
  aisle: string;
  sun: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  glass: string;
  /** Brillo propio de ventanas y lámparas (0–1). */
  glow: number;
};

export const DAY: ScenePalette = {
  skyTop: "#4aa8ec",
  skyLow: "#d9f1fb",
  fog: "#cfeaf0",
  grass: "#86c65a",
  grassAlt: "#79bb50",
  lawn: "#98d36a",
  hill: "#77b765",
  dirt: "#dcb98a",
  dirtDark: "#c9a271",
  yard: "#e9d6ae",
  leaf: ["#4f9d45", "#5fb04c", "#3f8a42", "#77b944"],
  trunk: "#8a5f3c",
  concrete: "#e7e3da",
  aisle: "#d3d6d6",
  sun: "#fff1d6",
  sunIntensity: 2.5,
  hemiSky: "#e4f4ff",
  hemiGround: "#a9b98a",
  hemiIntensity: 1.75,
  glass: "#a9d9ef",
  glow: 0,
};

export const NIGHT: ScenePalette = {
  skyTop: "#14274d",
  skyLow: "#4a6c9c",
  fog: "#263d5c",
  grass: "#3f7358",
  grassAlt: "#386850",
  lawn: "#477e5f",
  hill: "#2d5550",
  dirt: "#8d7f74",
  dirtDark: "#786b62",
  yard: "#8f877c",
  leaf: ["#2f6652", "#37735a", "#285a4c", "#417d5c"],
  trunk: "#5d4a40",
  concrete: "#b9b9bd",
  aisle: "#9da4ab",
  sun: "#b9cdff",
  sunIntensity: 1.9,
  hemiSky: "#8fb0e6",
  hemiGround: "#3e5a55",
  hemiIntensity: 2.1,
  glass: "#ffd98a",
  glow: 1,
};

/** Paredes y techos: se reparten entre los galpones para que cada uno se reconozca de lejos. */
export const BARN_COLORS: Array<{ wall: string; roof: string }> = [
  { wall: "#c8523f", roof: "#f2ede3" },
  { wall: "#f4efe4", roof: "#3f8f8a" },
  { wall: "#e9b04a", roof: "#8b4b37" },
  { wall: "#5b9bc4", roof: "#f0ece2" },
  { wall: "#f1e6cf", roof: "#c8523f" },
  { wall: "#8bb26a", roof: "#5e6f7a" },
];
