"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

import { getFeaturePanel, saveFeaturePanel, type FeaturePanel } from "../lib/api";
import type { AccessScope } from "../types";

/** Interruptores de módulos y funciones de una granja. Lo usa la propia granja y el superadmin. */
export function FeaturesEditor({ farmId, scope }: { farmId: string; scope: AccessScope }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["features", scope, farmId],
    queryFn: () => getFeaturePanel(scope, farmId),
    enabled: !!farmId,
  });
  if (error) return <p className="text-sm text-destructive">{(error as Error).message}</p>;
  if (isLoading || !data) return <Skeleton className="h-64 w-full rounded-lg" />;
  return <Editor key={JSON.stringify(data)} farmId={farmId} scope={scope} panel={data} />;
}

function Editor({ farmId, scope, panel }: { farmId: string; scope: AccessScope; panel: FeaturePanel }) {
  const qc = useQueryClient();
  const [offModules, setOffModules] = useState(() => new Set(panel.modules.filter((m) => !m.on).map((m) => m.key)));
  const [off, setOff] = useState(() => new Set(panel.features.filter((f) => !f.on).map((f) => f.key)));

  const save = useMutation({
    mutationFn: () => saveFeaturePanel(scope, farmId, { offModules: [...offModules], off: [...off] }),
    onSuccess: (next) => {
      qc.setQueryData(["features", scope, farmId], next);
      // El menú y los formularios salen de la sesión.
      void qc.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success("Guardado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const label = (key: string) => panel.modules.find((m) => m.key === key)?.label ?? key;
  const missing = (dependsOn: string[]): string[] => dependsOn.filter((d) => offModules.has(d));
  const moduleOn = (key: string): boolean => {
    const m = panel.modules.find((x) => x.key === key);
    return !!m && !offModules.has(key) && m.dependsOn.every(moduleOn);
  };

  const toggle = (set: Set<string>, apply: (s: Set<string>) => void, key: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.delete(key);
    else next.add(key);
    apply(next);
  };

  const groups = [
    ...panel.modules.map((m) => ({ ...m, features: panel.features.filter((f) => f.module === m.key) })),
    { key: "general", label: "General", description: "En toda la aplicación.", core: true, dependsOn: [], on: true, features: panel.features.filter((f) => f.module === "general") },
  ].filter((g) => !g.core || g.features.length > 0);

  const changed =
    [...offModules].sort().join() !== panel.modules.filter((m) => !m.on).map((m) => m.key).sort().join() ||
    [...off].sort().join() !== panel.features.filter((f) => !f.on).map((f) => f.key).sort().join();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Usa solo lo que necesitas</CardTitle>
          <CardDescription>
            Lo que apagues desaparece de la web y del celular para todos y deja de pedir datos. No se borra nada: si lo vuelves a encender, sigue ahí.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setOff(new Set(panel.features.filter((f) => f.key !== "withdrawal" || off.has(f.key)).map((f) => f.key)))}>
            Solo lo básico
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setOff(new Set()); setOffModules(new Set()); }}>
            Encender todo
          </Button>
          <span className="self-center text-xs text-muted-foreground">&quot;Solo lo básico&quot; apaga los detalles y deja los módulos. El tiempo de retiro no lo toca: evita vender carne con medicamento.</span>
        </CardContent>
      </Card>

      {groups.map((g) => {
        const blockedBy = missing(g.dependsOn);
        const active = g.key === "general" || moduleOn(g.key);
        return (
          <Card key={g.key}>
            <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
              <div className="space-y-1">
                <CardTitle className="text-base">{g.label}</CardTitle>
                <CardDescription>
                  {g.description}
                  {blockedBy.length > 0 && ` Necesita ${blockedBy.map(label).join(", ")}.`}
                </CardDescription>
              </div>
              {!g.core && (
                <Switch
                  aria-label={g.label}
                  checked={active}
                  disabled={blockedBy.length > 0}
                  onCheckedChange={(v) => toggle(offModules, setOffModules, g.key, v)}
                />
              )}
            </CardHeader>
            {active && g.features.length > 0 && (
              <CardContent className="divide-y">
                {g.features.map((f) => {
                  const parent = f.requires && off.has(f.requires) ? panel.features.find((x) => x.key === f.requires) : null;
                  return (
                    <label key={f.key} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                      <span className="space-y-0.5">
                        <span className="block text-sm font-medium">{f.label}</span>
                        <span className="block text-xs text-muted-foreground">
                          {f.description}
                          {parent && ` Necesita "${parent.label}".`}
                        </span>
                      </span>
                      <Switch checked={!off.has(f.key) && !parent} disabled={!!parent} onCheckedChange={(v) => toggle(off, setOff, f.key, v)} />
                    </label>
                  );
                })}
              </CardContent>
            )}
          </Card>
        );
      })}

      <div className="sticky bottom-0 flex justify-end border-t bg-background py-3">
        <Button disabled={!changed || save.isPending} onClick={() => save.mutate()}>Guardar cambios</Button>
      </div>
    </div>
  );
}
