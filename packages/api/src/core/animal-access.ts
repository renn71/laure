import type { AnimalType } from "@greeet/database";

/**
 * Madres y verracos comparten rutas (`/animals/:id`) pero son vistas con permisos distintos.
 * Los lechones con arete se manejan con las madres.
 */
const MOTHERS: AnimalType[] = ["MOTHER", "PIGLET"];
const BOARS: AnimalType[] = ["BOAR"];

/**
 * Tipos de animal que la persona puede tocar con lo que pide la ruta. `null` = sin límite por tipo
 * (la ruta no distingue, tiene los dos permisos, o entra por otro permiso de la lista).
 */
export function animalTypesFor(need: string[], permissions: string[]): AnimalType[] | null {
  const mothers = need.filter((k) => k.startsWith("animals.mothers."));
  const boars = need.filter((k) => k.startsWith("animals.boars."));
  if (!mothers.length || !boars.length) return null;
  const has = (keys: string[]) => keys.some((k) => permissions.includes(k));
  const others = need.filter((k) => !k.startsWith("animals.mothers.") && !k.startsWith("animals.boars."));
  if (has(others) || (has(mothers) && has(boars))) return null;
  return [...(has(mothers) ? MOTHERS : []), ...(has(boars) ? BOARS : [])];
}

/** Qué recibe la persona al pedir la lista de animales. */
export function animalListScope(permissions: string[]): { full: AnimalType[]; pick: AnimalType[] } {
  const can = (k: string) => permissions.includes(k);
  const full = [...(can("animals.mothers.view") ? MOTHERS : []), ...(can("animals.boars.view") ? BOARS : [])];
  // Para llenar un formulario basta con arete, tipo y ubicación: tratar, observar, vender; el verraco de un servicio; los padres de una ficha.
  const pickAll = ["medicine.treatments.create", "medicine.treatments.plan", "observations.notes.create", "sales.quick.create", "animals.mothers.edit", "animals.boars.edit"].some(can);
  const pick = pickAll ? [...MOTHERS, ...BOARS] : can("animals.mothers.cycles") ? BOARS : [];
  return { full, pick: pick.filter((t) => !full.includes(t)) };
}
