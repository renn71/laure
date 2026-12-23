/** Texto comparable: sin mayúsculas ni acentos, para que "vacunacion" encuentre "Vacunación". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** ¿Alguno de los campos contiene lo buscado? Una búsqueda vacía siempre coincide. */
export function matchesSearch(query: string, ...fields: (string | number | null | undefined)[]): boolean {
  const q = fold(query.trim());
  return !q || fields.some((f) => f != null && fold(String(f)).includes(q));
}
