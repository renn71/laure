/** Lectura del CSV de alta masiva de reproductores (el que guarda Excel, con `;` o `,`). */

export const IMPORT_COLUMNS = ["arete", "tipo", "raza", "linea", "nacimiento", "ingreso", "peso", "origen", "granja_origen", "guia", "notas"] as const;
export const IMPORT_MAX_ROWS = 500;

type Column = (typeof IMPORT_COLUMNS)[number];

export type ImportRow = { line: number; earTag: string; data?: Record<string, unknown>; error?: string };

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();

/** Separa en filas y celdas respetando comillas (una celda entre comillas puede traer el separador o saltos). */
export function splitCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const header = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = header.includes(";") ? ";" : header.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Acepta `31/12/2025` y `2025-12-31`; devuelve mediodía UTC para que no cambie de día por la zona horaria. */
function parseDate(value: string): string | null {
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
  const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const [y, m, d] = dmy ? [+dmy[3], +dmy[2], +dmy[1]] : ymd ? [+ymd[1], +ymd[2], +ymd[3]] : [0, 0, 0];
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  if (!y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString();
}

const TYPES: Record<string, string> = { "": "MOTHER", madre: "MOTHER", cerda: "MOTHER", verraco: "BOAR", macho: "BOAR", lechon: "PIGLET" };

export function parseAnimalCsv(text: string): ImportRow[] {
  const [header, ...lines] = splitCsv(text);
  const columns = (header ?? []).map((h) => normalize(h).replace(/\s+/g, "_"));
  if (!columns.includes("arete")) return [{ line: 1, earTag: "", error: "Falta la columna «arete» en la primera fila" }];

  const seen = new Set<string>();
  const out: ImportRow[] = [];
  lines.forEach((cells, index) => {
    if (cells.every((c) => c.trim() === "")) return;
    const get = (c: Column) => (columns.includes(c) ? (cells[columns.indexOf(c)] ?? "").trim() : "");
    const earTag = get("arete");
    const errors: string[] = [];
    if (!earTag) errors.push("sin arete");
    else if (seen.has(earTag.toLowerCase())) errors.push("arete repetido en el archivo");
    seen.add(earTag.toLowerCase());

    const type = TYPES[normalize(get("tipo"))];
    if (!type) errors.push(`tipo «${get("tipo")}» no reconocido (madre, verraco o lechón)`);

    const date = (c: "nacimiento" | "ingreso") => {
      if (!get(c)) return undefined;
      const iso = parseDate(get(c));
      if (!iso) errors.push(`fecha de ${c} inválida (usa día/mes/año)`);
      return iso ?? undefined;
    };
    const birthDate = date("nacimiento");
    const entryDate = date("ingreso");

    const weight = get("peso") ? Number(get("peso").replace(",", ".")) : undefined;
    if (weight !== undefined && !(weight > 0)) errors.push("peso inválido");

    const origin = normalize(get("origen"));
    const purchased = origin.startsWith("compra");
    if (origin && !purchased && !origin.startsWith("nacid")) errors.push("origen debe ser «comprado» o «nacido»");

    if (errors.length) {
      out.push({ line: index + 2, earTag, error: errors.join("; ") });
      return;
    }
    const data = {
      earTag,
      type,
      breed: get("raza") || undefined,
      line: get("linea") || undefined,
      birthDate,
      entryDate,
      weight,
      origin: purchased ? "PURCHASED" : origin ? "BORN" : undefined,
      originFarmName: get("granja_origen") || undefined,
      entryGmaNumber: get("guia") || undefined,
      notes: get("notas") || undefined,
    };
    out.push({ line: index + 2, earTag, data });
  });
  return out;
}
