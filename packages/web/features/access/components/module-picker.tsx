"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

import { GROUP_LABELS, type CatalogModule } from "../types";

/**
 * Lista de módulos con casillas. Los módulos núcleo no se pueden quitar; al activar uno se activan sus dependencias
 * y al quitarlo se quitan los que dependen de él. Se alimenta del catálogo de la API: un módulo nuevo aparece solo.
 */
export function ModulePicker({
  catalog,
  value,
  onChange,
  disabled,
}: {
  catalog: CatalogModule[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const selected = new Set(value);
  const byKey = new Map(catalog.map((m) => [m.key, m]));

  function toggle(mod: CatalogModule, on: boolean) {
    const next = new Set(selected);
    if (on) {
      const add = (k: string) => {
        const m = byKey.get(k);
        if (!m || next.has(k)) return;
        next.add(k);
        m.dependsOn.forEach(add);
      };
      add(mod.key);
    } else {
      const remove = (k: string) => {
        if (byKey.get(k)?.core || !next.has(k)) return;
        next.delete(k);
        catalog.filter((m) => m.dependsOn.includes(k)).forEach((m) => remove(m.key));
      };
      remove(mod.key);
    }
    onChange(catalog.map((m) => m.key).filter((k) => next.has(k)));
  }

  const groups = (Object.keys(GROUP_LABELS) as CatalogModule["group"][])
    .map((g) => ({ group: g, modules: catalog.filter((m) => m.group === g) }))
    .filter((g) => g.modules.length > 0);

  return (
    <div className="space-y-4">
      {groups.map(({ group, modules }) => (
        <div key={group} className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{GROUP_LABELS[group]}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {modules.map((m) => {
              const on = selected.has(m.key);
              return (
                <label
                  key={m.key}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                    on ? "border-primary-strong/40 bg-primary/20" : "hover:bg-muted/50",
                    (m.core || disabled) && "cursor-default",
                  )}
                >
                  <Checkbox
                    className="mt-0.5"
                    checked={on}
                    disabled={m.core || disabled}
                    onCheckedChange={(c) => toggle(m, c === true)}
                  />
                  <span className="space-y-0.5">
                    <span className="block text-sm font-medium leading-tight">
                      {m.label}
                      {m.core && <span className="ml-2 text-xs font-normal text-muted-foreground">siempre incluido</span>}
                    </span>
                    <span className="block text-xs text-muted-foreground">{m.description}</span>
                    {m.dependsOn.length > 0 && (
                      <span className="block text-[11px] text-muted-foreground/80">
                        Requiere: {m.dependsOn.map((d) => byKey.get(d)?.label ?? d).join(", ")}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
