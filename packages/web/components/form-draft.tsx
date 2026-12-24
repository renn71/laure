"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { History } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import type { FormDraft } from "@/hooks/use-form-draft";
import { draftKey, onDraftsChanged, readDraft } from "@/lib/form-drafts";
import { cn } from "@/lib/utils";

function when(at: number) {
  const d = new Date(at);
  const time = d.toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false });
  return d.toDateString() === new Date().toDateString() ? `hoy a las ${time}` : `el ${d.toLocaleDateString("es-BO", { day: "numeric", month: "long" })} a las ${time}`;
}

/** Aviso de que el formulario se abrió con un borrador, con la opción de empezar de cero. */
export function DraftNotice({ draft, note, className }: { draft: FormDraft; note?: string; className?: string }) {
  // El diálogo pone el foco en el primer control al abrirse: si fuera este botón, un Enter borraría el borrador.
  const [focusable, setFocusable] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setFocusable(true), 500);
    return () => clearTimeout(t);
  }, [draft.restoredAt]);
  if (draft.restoredAt === null) return null;
  return (
    <div role="status" className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-muted px-3 py-1.5 text-[13px]", className)}>
      <History className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        Sigues con tu borrador, guardado {when(draft.restoredAt)}.{note ? ` ${note}` : ""}
      </span>
      <Button type="button" variant="ghost" size="sm" tabIndex={focusable ? undefined : -1} className="-mr-2 h-7" onClick={draft.discard}>
        Empezar de cero
      </Button>
    </div>
  );
}

/** Texto del botón que abre el formulario: si hay un borrador esperando, lo dice. */
export function DraftLabel({ form, children }: { form: string; children: ReactNode }) {
  const { user } = useAuth();
  const key = user?.activeFarmId ? draftKey(user.id, user.activeFarmId, form) : null;
  const pending = useSyncExternalStore(onDraftsChanged, () => key !== null && readDraft(key) !== null, () => false);
  return <>{pending ? "Continuar borrador" : children}</>;
}
