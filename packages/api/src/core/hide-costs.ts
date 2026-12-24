/** Montos dentro de las fichas de lotes y animales: costo de compra, costo heredado, costo por kilo… */
const isMoney = (key: string) => key.endsWith("Bob") || key === "inheritedCost";
const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

function blank(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(blank);
  if (!isPlain(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, isMoney(k) ? null : blank(v)]));
}

/** Respuesta de `/batches…` o `/animals…` sin montos si la persona no tiene "Ver costos". */
export function hideCosts(path: string, permissions: string[], payload: unknown): unknown {
  const can = (k: string) => permissions.includes(k);
  if (/^batches(\/|$)/.test(path)) return can("batches.lots.costs") ? payload : blank(payload);
  if (/^animals(\/|$)/.test(path)) {
    const mothers = can("animals.mothers.costs");
    const boars = can("animals.boars.costs");
    if (mothers && boars) return payload;
    // Cada ficha según su tipo; lo que no dice el tipo (historiales) se oculta si falta cualquiera de los dos.
    const row = (r: unknown) => (isPlain(r) && typeof r.type === "string" && (r.type === "BOAR" ? boars : mothers) ? r : blank(r));
    return Array.isArray(payload) ? payload.map(row) : row(payload);
  }
  return payload;
}
