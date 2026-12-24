"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { SearchField } from "@/components/ds";
import { Checkbox } from "@/components/ui/checkbox";
import { matchesSearch } from "@/lib/search";
import { cn } from "@/lib/utils";

import type { CatalogModule, CatalogView } from "../types";

/** Las cuatro acciones de siempre van en columnas; las propias de cada vista (pesar, cerrar…) van aparte. */
const COLUMNS = [
  { action: "view", label: "Ver" },
  { action: "create", label: "Crear" },
  { action: "edit", label: "Editar" },
  { action: "delete", label: "Eliminar" },
] as const;
/** «Editar» que en realidad es una acción concreta (en lotes, registrar bajas): va como botón con su nombre. */
const NAMED_ACTIONS = new Set(["batches.lots.edit"]);
const isColumn = (p: { key: string; action: string }) => !NAMED_ACTIONS.has(p.key) && COLUMNS.some((c) => c.action === p.action);
const GRID = "@2xl:grid @2xl:grid-cols-[minmax(0,1fr)_repeat(4,4.25rem)] @2xl:items-center @2xl:gap-x-0";

const viewKeyOf = (v: CatalogView) => v.permissions.find((p) => p.action === "view")?.key;

/** Lista de pantallas como en el menú; en cada una se marca qué puede hacer el puesto. */
export function PermissionMatrix({
  modules,
  value,
  onChange,
  canGrant,
  disabled,
}: {
  modules: CatalogModule[];
  value: string[];
  onChange: (next: string[]) => void;
  /** Nadie puede dar un permiso que no tiene. */
  canGrant: (key: string) => boolean;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [closed, setClosed] = useState<Set<string>>(() => new Set());
  const on = new Set(value);

  const setKeys = (keys: string[], v: boolean) => {
    const next = new Set(on);
    for (const k of keys) {
      if (v ? canGrant(k) : true) next[v ? "add" : "delete"](k);
    }
    onChange([...next]);
  };

  /** Hacer algo en una pantalla implica verla; quitar "Ver" quita todo lo demás de esa pantalla. */
  const toggle = (view: CatalogView, key: string, v: boolean) => {
    const seeKey = viewKeyOf(view);
    if (v) setKeys(seeKey ? [seeKey, key] : [key], true);
    else setKeys(key === seeKey ? view.permissions.map((p) => p.key) : [key], false);
  };

  const shown = modules
    .map((m) => ({ ...m, views: m.views.filter((v) => matchesSearch(search, m.label, v.label, ...v.permissions.map((p) => p.label))) }))
    .filter((m) => m.views.length > 0);

  return (
    <div className="@container space-y-3">
      <SearchField value={search} onChange={setSearch} placeholder="Buscar una pantalla o acción…" />
      {shown.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Ninguna pantalla coincide.</p>}
      {shown.map((m) => {
        const all = m.views.flatMap((v) => v.permissions.map((p) => p.key));
        const see = m.views.map(viewKeyOf).filter((k): k is string => !!k);
        const visible = see.filter((k) => on.has(k)).length;
        const preset = !all.some((k) => on.has(k)) ? "none" : all.every((k) => on.has(k)) ? "all" : all.every((k) => on.has(k) === see.includes(k)) ? "view" : "custom";
        const open = !!search.trim() || !closed.has(m.key);
        return (
          <section key={m.key} className="overflow-hidden rounded-lg border">
            <header className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-muted/40 px-3 py-2">
              <button
                type="button"
                aria-expanded={open}
                className="flex min-w-0 basis-full items-center gap-2 text-left @md:flex-1 @md:basis-0"
                onClick={() => setClosed((s) => { const n = new Set(s); if (n.has(m.key)) n.delete(m.key); else n.add(m.key); return n; })}
              >
                <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />
                <span className="truncate text-sm font-semibold">{m.label}</span>
                <span className={cn("shrink-0 text-xs tabular-nums", visible ? "font-medium text-primary-strong" : "text-muted-foreground")}>
                  {visible} de {see.length}
                </span>
              </button>
              <div role="group" aria-label={`Todo ${m.label}`} className="flex shrink-0 gap-0.5 rounded-md border bg-background p-0.5">
                {([["none", "Nada"], ["view", "Solo ver"], ["all", "Todo"]] as const).map(([p, label]) => (
                  <button
                    key={p}
                    type="button"
                    disabled={disabled}
                    aria-pressed={preset === p}
                    onClick={() => {
                      const next = new Set([...on].filter((k) => !all.includes(k)));
                      for (const k of p === "all" ? all : p === "view" ? see : []) if (canGrant(k)) next.add(k);
                      onChange([...next]);
                    }}
                    className={cn(
                      "h-7 rounded px-2.5 text-xs font-medium transition-colors disabled:pointer-events-none",
                      preset === p ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </header>

            {open && (
              <div className="divide-y border-t">
                <div className={cn("hidden px-3 py-1.5 text-xs text-muted-foreground", GRID)}>
                  <span>Pantalla</span>
                  {COLUMNS.map((c) => <span key={c.action} className="text-center">{c.label}</span>)}
                </div>
                {m.views.map((v) => {
                  const extras = v.permissions.filter((p) => !isColumn(p));
                  const seeKey = viewKeyOf(v);
                  return (
                    <div key={v.key} className="px-3 py-2.5">
                      <div className={cn("space-y-2 @2xl:space-y-0", GRID)}>
                        <p className={cn("text-sm font-medium", seeKey && !on.has(seeKey) && "text-muted-foreground")}>{v.label}</p>
                        <div className="flex flex-wrap gap-x-5 gap-y-2 @2xl:contents">
                          {COLUMNS.map((c) => {
                            const p = v.permissions.find((x) => x.action === c.action && isColumn(x));
                            if (!p) return <span key={c.action} aria-hidden className="hidden text-center text-muted-foreground/40 @2xl:block">—</span>;
                            const checked = on.has(p.key);
                            return (
                              <label key={c.action} title={p.label} className="flex min-h-6 cursor-pointer items-center gap-2 text-xs @2xl:justify-center">
                                <Checkbox
                                  checked={checked}
                                  disabled={disabled || (!checked && !canGrant(p.key))}
                                  onCheckedChange={(x) => toggle(v, p.key, x === true)}
                                  aria-label={`${v.label}: ${p.label}`}
                                />
                                <span className="@2xl:hidden">{c.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                      {extras.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {extras.map((p) => {
                            const checked = on.has(p.key);
                            return (
                              <button
                                key={p.key}
                                type="button"
                                role="switch"
                                aria-checked={checked}
                                disabled={disabled || (!checked && !canGrant(p.key))}
                                onClick={() => toggle(v, p.key, !checked)}
                                className={cn(
                                  "min-h-7 rounded-full border px-2.5 text-xs transition-colors disabled:opacity-50",
                                  checked ? "border-primary-strong bg-primary/20 font-medium text-primary-strong" : "text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                                )}
                              >
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
