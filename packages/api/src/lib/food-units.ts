/**
 * El alimento se compra en la unidad del insumo (kg, bolsa, saco, quintal…) pero se consume en kg.
 * Devuelve cuántos kg hay en una unidad del insumo; para unidades tipo bolsa usa el peso de la bolsa.
 * null = no se puede convertir (falta el peso de la bolsa). Puro.
 */
export function kgPerUnit(unit: string, bagWeightKg?: number | null): number | null {
  const u = normalizeUnit(unit);
  if (/^(kg|kgs|kilo|kilos|kilogramo|kilogramos)$/.test(u)) return 1;
  if (/^(g|gr|gramo|gramos)$/.test(u)) return 0.001;
  if (/^(t|tn|ton|tonelada|toneladas)$/.test(u)) return 1000;
  // Quintal boliviano (100 libras).
  if (/^(qq|quintal|quintales)$/.test(u)) return 46;
  if (/^(lb|lbs|libra|libras)$/.test(u)) return 0.46;
  return bagWeightKg && bagWeightKg > 0 ? bagWeightKg : null;
}

const normalizeUnit = (unit: string) => unit.trim().toLowerCase().replace(/\.$/, "");

/** "Kg" y "kilos" son la misma unidad; "ml" y "frasco" no. */
export function sameUnit(a: string, b: string): boolean {
  const kg = kgPerUnit(a);
  return normalizeUnit(a) === normalizeUnit(b) || (kg != null && kg === kgPerUnit(b));
}
