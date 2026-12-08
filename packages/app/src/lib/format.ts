/** Utilidades de números y fechas para formularios de campo (Bolivia: coma decimal). */

/** Convierte "12,5" o "12.5" a número; `null` si está vacío o no es válido. */
export function parseDecimal(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const t = raw.trim().replace(/\s/g, '').replace(',', '.');
  if (t === '' || t === '.' || t === '-') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Número → texto editable con coma decimal y sin ceros sobrantes. */
export function formatDecimalInput(n: number, decimals = 2): string {
  const fixed = Number(n.toFixed(decimals));
  return String(fixed).replace('.', ',');
}

/** Número para mostrar: "1.234,5". */
export function formatNumber(n: number | null | undefined, decimals = 1): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return n.toLocaleString('es-BO', { maximumFractionDigits: decimals, minimumFractionDigits: 0 });
}

export function formatKg(n: number | null | undefined, decimals = 1): string {
  return n == null ? '—' : `${formatNumber(n, decimals)} kg`;
}

/** Fecha local "AAAA-MM-DD" (sin desfase por zona horaria). */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function addDays(key: string, days: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** Fecha local a ISO al mediodía (evita que cambie de día al pasar a UTC). */
export function dateKeyToISO(key: string): string {
  const d = fromDateKey(key);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

/** "Hoy", "Ayer", "Mañana" o "lun 21 oct". */
export function describeDateKey(key: string): string {
  const today = todayKey();
  if (key === today) return 'Hoy';
  if (key === addDays(today, -1)) return 'Ayer';
  if (key === addDays(today, 1)) return 'Mañana';
  return fromDateKey(key).toLocaleDateString('es-BO', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-BO', { day: 'numeric', month: 'short' });
}

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
