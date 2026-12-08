const bobFormatter = new Intl.NumberFormat("es-BO", {
  style: "currency",
  currency: "BOB",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function bob(value: number | null | undefined): string {
  return bobFormatter.format(value ?? 0);
}

export function pct(value: number | null | undefined): string {
  return `${(value ?? 0).toFixed(1)}%`;
}

export function shortDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** `YYYY-MM-DD` en hora local (toISOString usaría UTC y en Bolivia adelanta el día de noche). */
export function toDateInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Fecha local a partir de una clave `YYYY-MM-DD`. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** `YYYY-MM-DD` del primer día del mes actual, para los filtros de periodo. */
export function monthStartInput(): string {
  const now = new Date();
  return toDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
}

export function todayInput(): string {
  return toDateInput(new Date());
}

/** Convierte un `<input type="date">` a ISO con offset, como espera la API. */
export function dateInputToIso(value: string, endOfDay = false): string {
  const [y, m, d] = value.split("-").map(Number);
  const date = endOfDay ? new Date(y, m - 1, d, 23, 59, 59, 999) : new Date(y, m - 1, d, 12, 0, 0, 0);
  return date.toISOString();
}
