"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle, X } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch, readJson } from "@/lib/api";
import { cn } from "@/lib/utils";

type Step = { key: string; label: string; hint: string; href: string; done: boolean };

const storageKey = (farmId: string) => `laure.getting-started.hidden.${farmId}`;
function readHidden(farmId: string): boolean {
  try {
    return localStorage.getItem(storageKey(farmId)) === "1";
  } catch {
    return false;
  }
}

/** Lista de primeros pasos para el administrador de una granja nueva. Desaparece cuando todo está hecho. */
export function GettingStartedCard({ farmId }: { farmId: string }) {
  const [hidden, setHidden] = useState(() => readHidden(farmId));
  const { data } = useQuery({
    queryKey: ["getting-started", farmId],
    queryFn: async (): Promise<{ on: boolean; steps: Step[] }> => readJson(await apiFetch(`/farms/${farmId}/getting-started`)),
    enabled: !!farmId && !hidden,
    staleTime: 60_000,
  });
  if (hidden || !data?.on) return null;
  const done = data.steps.filter((s) => s.done).length;
  if (done === data.steps.length) return null;

  const hide = () => {
    try {
      localStorage.setItem(storageKey(farmId), "1");
    } catch {
      /* sin almacenamiento: se oculta solo en esta visita */
    }
    setHidden(true);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">Primeros pasos</CardTitle>
          <CardDescription>
            {done} de {data.steps.length} listos. Se marcan solos a medida que cargas la granja.
          </CardDescription>
        </div>
        <button type="button" onClick={hide} aria-label="Ocultar primeros pasos" className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
          <X className="size-4" />
        </button>
      </CardHeader>
      <CardContent>
        <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary-strong transition-all" style={{ width: `${(done / data.steps.length) * 100}%` }} />
        </div>
        <ul className="grid gap-1 sm:grid-cols-2">
          {data.steps.map((s) => (
            <li key={s.key}>
              <Link href={s.href} className="flex items-start gap-2.5 rounded-md p-2 transition-colors hover:bg-accent">
                {s.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary-strong" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                <span>
                  <span className={cn("block text-sm font-medium", s.done && "text-muted-foreground line-through")}>{s.label}</span>
                  <span className="block text-xs text-muted-foreground">{s.hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
