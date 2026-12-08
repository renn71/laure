/** Reglas de SENASAG (REGENSA, producción porcina) que el sistema aplica. Funciones puras. */

export const BOLIVIA_DEPARTMENTS = [
  "Beni", "Chuquisaca", "Cochabamba", "La Paz", "Oruro", "Pando", "Potosí", "Santa Cruz", "Tarija",
] as const;

export type FarmCategory = { category: 1 | 2 | 3 | 4; label: string };

/** Categoría del establecimiento según el número de vientres (artículo de registro porcino). */
export function farmCategory(sows: number): FarmCategory | null {
  if (sows <= 0) return null;
  if (sows > 499) return { category: 1, label: "Producción grande (500 vientres o más)" };
  if (sows >= 100) return { category: 2, label: "Producción mediana (100 a 499 vientres)" };
  if (sows >= 6) return { category: 3, label: "Producción pequeña (6 a 99 vientres)" };
  return { category: 4, label: "Crianza familiar (1 a 5 vientres)" };
}

/**
 * Santa Cruz es zona libre de peste porcina clásica sin vacunación: no admite cerdos vivos
 * del resto del país. Devuelve el aviso a mostrar, o null si el ingreso no tiene observación.
 */
export function movementWarning(farmDepartment: string | null | undefined, originDepartment: string | null | undefined): string | null {
  if (!farmDepartment || !originDepartment) return null;
  if (farmDepartment === "Santa Cruz" && originDepartment !== "Santa Cruz") {
    return `Santa Cruz es zona libre de peste porcina clásica: no se permite ingresar cerdos vivos desde ${originDepartment}. Confirma con SENASAG antes de mover los animales.`;
  }
  return null;
}

/** En Santa Cruz (zona libre) la vacunación contra la peste porcina clásica está prohibida. */
export function csfVaccineWarning(department: string | null | undefined, productName: string): string | null {
  const name = productName.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  if (department !== "Santa Cruz" || !/peste porcina|colera porcin|\bppc\b/.test(name)) return null;
  return "En Santa Cruz está prohibido vacunar contra la peste porcina clásica (zona libre). Consulta a tu veterinario antes de aplicar.";
}
