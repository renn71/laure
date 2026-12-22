const QTY = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 3, useGrouping: "always" } as Intl.NumberFormatOptions);

/** Cantidad para mostrar (kg, ml, dosis): "4.289,9", sin restos de redondeo. */
export function fmtQty(n: number | null | undefined): string {
  return n == null || !Number.isFinite(n) ? "—" : QTY.format(n);
}
