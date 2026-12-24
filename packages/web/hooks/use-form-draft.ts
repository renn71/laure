"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/hooks/use-auth";
import { draftKey, readDraft, removeDraft, writeDraft } from "@/lib/form-drafts";

type Fields = Record<string, readonly [value: unknown, set: (v: never) => void]>;

/**
 * Guarda lo que se va escribiendo y lo recupera al volver a abrir el formulario, aunque se haya cerrado la pestaña
 * o vencido la sesión. Llamar a `clear()` cuando el registro se guardó de verdad y mostrar `<DraftNotice>` arriba
 * del formulario. No usar con contraseñas ni archivos.
 */
export function useFormDraft(
  form: string,
  {
    open = true,
    fields,
    initial,
    stamp,
  }: {
    /** El formulario está a la vista y es para crear (no al editar un registro que ya existe). */
    open?: boolean;
    fields: Fields;
    /** Valores de arranque que llegan después (p. ej. del pedido): mientras no cambien, no hay nada que guardar. */
    initial?: Record<string, unknown>;
    /** Versión del dato que se edita: si cambió desde que se guardó el borrador, el borrador se descarta. */
    stamp?: string;
  },
) {
  const { user } = useAuth();
  const key = user?.activeFarmId ? draftKey(user.id, user.activeFarmId, form) : null;
  const active = open && key !== null;

  const values = Object.fromEntries(Object.entries(fields).map(([k, [v]]) => [k, v]));
  const [atMount] = useState(values);
  const start: Record<string, unknown> = { ...atMount, ...initial };
  const text = JSON.stringify(values);
  const dirty = text !== JSON.stringify(Object.fromEntries(Object.keys(values).map((k) => [k, start[k]])));

  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const latest = useRef({ fields, start, dirty });
  /** Se guardó algo desde que se abrió. */
  const touched = useRef(false);
  /** Ya se registró: lo que queda en pantalla no es un borrador. */
  const done = useRef(false);
  /** Recién abierto: lo que hay en pantalla todavía no es lo recuperado y no debe pisar el borrador. */
  const opening = useRef(false);

  useEffect(() => {
    latest.current = { fields, start, dirty };
  });

  const apply = useCallback((from: Record<string, unknown>) => {
    for (const [k, [current, set]] of Object.entries(latest.current.fields)) {
      if (k in from && typeof from[k] === typeof (latest.current.start[k] ?? current ?? from[k])) (set as (v: unknown) => void)(from[k]);
    }
  }, []);

  const discard = useCallback(() => {
    if (key) removeDraft(key);
    touched.current = false;
    setRestoredAt(null);
    apply(latest.current.start);
  }, [key, apply]);

  const clear = useCallback(() => {
    done.current = true;
    if (key) removeDraft(key);
  }, [key]);

  // Al abrir: recuperar. Al cerrar o salir de la página con algo escrito: avisar que quedó guardado.
  useEffect(() => {
    if (!active || !key) return;
    toast.dismiss(key);
    touched.current = false;
    done.current = false;
    opening.current = true;
    let saved = readDraft(key);
    if (saved && saved.stamp !== stamp) {
      removeDraft(key);
      saved = null;
    }
    if (saved) apply(saved.values);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el borrador vive en el navegador y solo se lee al abrir
    setRestoredAt(saved?.at ?? null);
    return () => {
      if (touched.current && latest.current.dirty && !done.current) {
        toast("Lo que escribiste quedó como borrador", { id: key, action: { label: "Descartar", onClick: discard } });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `stamp` solo importa al abrir
  }, [active, key, apply, discard]);

  useEffect(() => {
    if (!active || !key) return;
    if (opening.current) {
      opening.current = false;
      return;
    }
    if (!dirty) {
      if (touched.current) removeDraft(key);
      touched.current = false;
      done.current = false;
      return;
    }
    if (done.current) return;
    touched.current = true;
    writeDraft(key, JSON.parse(text) as Record<string, unknown>, stamp);
  }, [active, key, dirty, text, stamp]);

  return { restoredAt: active && dirty ? restoredAt : null, clear, discard };
}

export type FormDraft = ReturnType<typeof useFormDraft>;
