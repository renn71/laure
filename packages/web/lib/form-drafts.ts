/**
 * Borradores de formularios en este navegador. Se guardan por usuario y granja: otra persona en la misma
 * computadora no los ve en sus formularios. Nunca usar en formularios con contraseñas.
 */
const PREFIX = "greeet.draft:";
const CHANGED = "greeet:draft";
/** Pasado este tiempo un borrador ya no se ofrece. */
export const DRAFT_TTL_MS = 7 * 86_400_000;

export type StoredDraft = { at: number; values: Record<string, unknown>; stamp?: string };

export const draftKey = (userId: string, farmId: string, form: string) => `${PREFIX}${userId}:${farmId}:${form}`;

function changed() {
  window.dispatchEvent(new Event(CHANGED));
}

export function parseDraft(raw: string | null, now = Date.now()): StoredDraft | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as StoredDraft;
    if (typeof d?.at !== "number" || !d.values || typeof d.values !== "object") return null;
    return now - d.at > DRAFT_TTL_MS ? null : d;
  } catch {
    return null;
  }
}

export function readDraft(key: string): StoredDraft | null {
  try {
    return parseDraft(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function writeDraft(key: string, values: Record<string, unknown>, stamp?: string) {
  try {
    // Al volver a abrir el formulario no cambia nada: se conserva la hora en que se escribió.
    const prev = readDraft(key);
    if (prev && prev.stamp === stamp && JSON.stringify(prev.values) === JSON.stringify(values)) return;
    window.localStorage.setItem(key, JSON.stringify({ at: Date.now(), values, stamp } satisfies StoredDraft));
    if (!prev) changed();
  } catch {
    // Sin espacio o almacenamiento bloqueado: el formulario sigue funcionando, solo que sin borrador.
  }
}

export function removeDraft(key: string) {
  try {
    if (window.localStorage.getItem(key) === null) return;
    window.localStorage.removeItem(key);
    changed();
  } catch {
    // Igual que arriba.
  }
}

/** Avisa cuando aparece o desaparece un borrador, en esta pestaña o en otra. */
export function onDraftsChanged(fn: () => void) {
  window.addEventListener(CHANGED, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener("storage", fn);
  };
}
