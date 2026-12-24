"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type PageTab = {
  value: string;
  label: string;
  content: ReactNode;
  /** Número junto al nombre (0 o sin valor: no se muestra). */
  count?: number;
  tone?: "danger" | "warning" | "muted";
  /** Pestaña apagada (función desactivada, sin permiso…): no se muestra. */
  hidden?: boolean;
};

function Count({ n, tone = "muted" }: { n: number; tone?: PageTab["tone"] }) {
  return (
    <span
      className={cn(
        "rounded-full px-1.5 text-[10px] font-medium tabular-nums",
        tone === "danger" && "bg-destructive/15 text-destructive",
        tone === "warning" && "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        tone === "muted" && "bg-foreground/10 text-muted-foreground",
      )}
    >
      {n}
    </span>
  );
}

/**
 * Pestañas de una página: en vez de apilar secciones y alargar el scroll, cada una en su pestaña.
 * La pestaña abierta queda en la dirección (`?tab=`), así se puede enlazar y sobrevive a recargar.
 * En el celular la barra se desliza de lado en vez de partirse en varias filas.
 * Con una sola pestaña visible no se dibuja la barra.
 */
export function PageTabs({ tabs, param = "tab", className }: { tabs: PageTab[]; param?: string; className?: string }) {
  const visible = tabs.filter((t) => !t.hidden);
  const first = visible[0]?.value ?? "";
  const [value, setValue] = useState<string | null>(null);
  const current = visible.some((t) => t.value === value) ? value! : first;

  // Se lee después de montar para no romper la hidratación. No se comprueba aquí si la pestaña existe:
  // los permisos pueden llegar más tarde y mostrarla entonces.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(param);
    if (fromUrl) setValue(fromUrl);
  }, [param]);

  if (visible.length === 0) return null;
  if (visible.length === 1) return <>{visible[0].content}</>;

  const change = (v: string) => {
    setValue(v);
    const url = new URL(window.location.href);
    if (v === first) url.searchParams.delete(param);
    else url.searchParams.set(param, v);
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <Tabs value={current} onValueChange={change} className={cn("gap-4", className)}>
      <TabsList>
        {visible.map((t) => (
          <TabsTrigger key={t.value} value={t.value}>
            {t.label}
            {t.count != null && t.count > 0 && <Count n={t.count} tone={t.tone} />}
          </TabsTrigger>
        ))}
      </TabsList>
      {visible.map((t) => (
        <TabsContent key={t.value} value={t.value} className="flex flex-col gap-4 data-[state=inactive]:hidden">
          {t.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
