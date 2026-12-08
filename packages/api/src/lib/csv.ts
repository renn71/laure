/** Serializa filas planas a CSV con BOM, para que Excel respete los acentos. */
export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  if (rows.length === 0) return "﻿";
  const cols = columns ?? Object.keys(rows[0]);
  const escape = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    let raw = value instanceof Date ? value.toISOString() : String(value);
    // Un texto que empieza con = + - @ lo ejecutaría Excel como fórmula (inyección CSV); los números no se tocan.
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(raw)) raw = `'${raw}`;
    return /[",;\n\r]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
  };
  const lines = [cols.join(","), ...rows.map((row) => cols.map((c) => escape(row[c])).join(","))];
  return `﻿${lines.join("\n")}\n`;
}
