import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useFarm } from './use-farm';

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

type Fields = Record<string, readonly [value: string | null, set: (v: never) => void]>;
type Saved = { at: number; values: Record<string, string | null> };

/**
 * Guarda en el teléfono lo que se va escribiendo y lo recupera al volver a abrir el formulario (llamada, app cerrada,
 * sin batería). Llamar a `clear()` cuando el registro se guardó o quedó en la cola sin conexión, y mostrar
 * `<DraftNotice>` arriba del formulario. No usar con contraseñas ni fotos.
 */
export function useDraft(form: string, fields: Fields) {
  const { user, farmId } = useFarm();
  const key = user && farmId ? `greeet.draft:${user.id}:${farmId}:${form}` : null;

  const values = Object.fromEntries(Object.entries(fields).map(([k, [v]]) => [k, v]));
  const [start] = useState(values);
  const text = JSON.stringify(values);
  const dirty = text !== JSON.stringify(start);

  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  /** Hasta leer lo guardado no se escribe nada, para no pisarlo. */
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(fields);
  const done = useRef(false);

  useEffect(() => {
    latest.current = fields;
  });

  const apply = useCallback((from: Saved['values']) => {
    for (const [k, [, set]] of Object.entries(latest.current)) {
      if (k in from) (set as (v: string | null) => void)(from[k]);
    }
  }, []);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    void read(key).then((saved) => {
      if (!alive) return;
      if (saved) {
        apply(saved.values);
        setRestoredAt(saved.at);
      }
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [key, apply]);

  useEffect(() => {
    if (!key || !loaded || done.current) return;
    const saving = dirty
      ? AsyncStorage.setItem(key, JSON.stringify({ at: Date.now(), values: JSON.parse(text) } satisfies Saved))
      : AsyncStorage.removeItem(key);
    saving.catch(() => {});
  }, [key, loaded, dirty, text]);

  const clear = useCallback(() => {
    done.current = true;
    if (key) AsyncStorage.removeItem(key).catch(() => {});
  }, [key]);

  const discard = useCallback(() => {
    setRestoredAt(null);
    apply(start);
  }, [apply, start]);

  return { restoredAt: dirty ? restoredAt : null, clear, discard };
}

export type Draft = ReturnType<typeof useDraft>;

async function read(key: string): Promise<Saved | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    if (saved.values && Date.now() - saved.at < TTL_MS) return saved;
    await AsyncStorage.removeItem(key);
  } catch {
    // Un borrador ilegible no debe impedir abrir el formulario.
  }
  return null;
}
