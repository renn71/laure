const QTY = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 3, useGrouping: "always" } as Intl.NumberFormatOptions);

/** Cantidad para mostrar (kg, ml, dosis): "4.289,9", sin restos de redondeo. */
export function fmtQty(n: unknown): string {
  const v = n == null || n === "" ? NaN : Number(n);
  return Number.isFinite(v) ? QTY.format(v) : "—";
}
