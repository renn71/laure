/** Kg que hay en una unidad de peso; null si no es de peso (bolsa, saco, frasco). La API usa la misma tabla (lib/food-units.ts). */
export function kgPerUnit(unit: string): number | null {
  const u = unit.trim().toLowerCase().replace(/\.$/, "");
  if (/^(kg|kgs|kilo|kilos|kilogramo|kilogramos)$/.test(u)) return 1;
  if (/^(g|gr|gramo|gramos)$/.test(u)) return 0.001;
  if (/^(t|tn|ton|tonelada|toneladas)$/.test(u)) return 1000;
  if (/^(qq|quintal|quintales)$/.test(u)) return 46;
  if (/^(lb|lbs|libra|libras)$/.test(u)) return 0.46;
  return null;
}
