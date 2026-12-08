"use client";

import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { bob, parseDateKey, toDateInput } from "../lib/format";
import type { CashFlow } from "../types";

type Bucket = { key: string; label: string; inBob: number; outBob: number };
type Grain = "day" | "week" | "month";

const DAY_MS = 86_400_000;

function grainFor(days: number): Grain {
  if (days <= 45) return "day";
  if (days <= 190) return "week";
  return "month";
}

function bucketStart(d: Date, grain: Grain): Date {
  if (grain === "month") return new Date(d.getFullYear(), d.getMonth(), 1);
  if (grain === "week") {
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); // lunes
    return s;
  }
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function bucketLabel(d: Date, grain: Grain): string {
  if (grain === "month") return d.toLocaleDateString("es-BO", { month: "short", year: "2-digit" });
  const day = d.toLocaleDateString("es-BO", { day: "numeric", month: "short" });
  return grain === "week" ? `Sem. ${day}` : day;
}

/** Rellena el periodo completo (la API solo devuelve días con movimientos) y agrupa por día, semana o mes. */
function buildBuckets(byDay: CashFlow["byDay"], from: Date, to: Date): { grain: Grain; buckets: Bucket[] } {
  const days = Math.max(1, Math.round((to.getTime() - from.getTime()) / DAY_MS) + 1);
  const grain = grainFor(days);
  const map = new Map<string, Bucket>();
  for (let d = bucketStart(from, grain); d <= to; ) {
    const key = toDateInput(d);
    map.set(key, { key, label: bucketLabel(d, grain), inBob: 0, outBob: 0 });
    if (grain === "month") d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    else d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (grain === "week" ? 7 : 1));
  }
  for (const row of byDay) {
    const b = map.get(toDateInput(bucketStart(parseDateKey(row.date), grain)));
    if (!b) continue;
    b.inBob += row.inBob;
    b.outBob += row.outBob;
  }
  return { grain, buckets: [...map.values()] };
}

const GRAIN_LABEL: Record<Grain, string> = { day: "por día", week: "por semana", month: "por mes" };

/**
 * Barras divergentes: entradas hacia arriba, salidas hacia abajo de la línea base.
 * La posición codifica la dirección; el color solo la refuerza.
 */
export function CashFlowChart({ flow, from, to }: { flow: CashFlow; from: Date; to: Date }) {
  const { grain, buckets } = useMemo(() => buildBuckets(flow.byDay, from, to), [flow.byDay, from, to]);
  const [hover, setHover] = useState<number | null>(null);

  const max = Math.max(1, ...buckets.map((b) => Math.max(b.inBob, b.outBob)));
  const active = hover !== null ? buckets[hover] : null;
  const ticks = buckets.length <= 1 ? [0] : [0, Math.floor((buckets.length - 1) / 2), buckets.length - 1];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Movimiento {GRAIN_LABEL[grain]}</span>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-[2px] bg-[var(--cash-in)]" /> Entradas
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-[2px] bg-[var(--cash-out)]" /> Salidas
          </span>
        </div>
      </div>

      <div className="relative">
        {/* Escala: el máximo arriba y abajo de la línea base */}
        <span className="pointer-events-none absolute left-0 top-0 text-[10px] tabular-nums text-muted-foreground/80">{bob(max)}</span>
        <span className="pointer-events-none absolute bottom-0 left-0 text-[10px] tabular-nums text-muted-foreground/80">−{bob(max)}</span>
        {/* Tooltip */}
        {active && hover !== null && (
          <div
            className="pointer-events-none absolute -top-2 z-10 min-w-40 rounded-md border bg-popover px-2.5 py-2 text-xs shadow-sm"
            style={{
              left: `calc(4rem + (100% - 4rem) * ${(hover + 0.5) / buckets.length})`,
              transform: `translate(${hover / buckets.length > 0.6 ? "-100%" : hover / buckets.length < 0.4 ? "0" : "-50%"}, -100%)`,
            }}
          >
            <p className="mb-1 font-medium">{active.label}</p>
            <p className="flex justify-between gap-4"><span className="text-muted-foreground">Entradas</span><span className="tabular-nums">{bob(active.inBob)}</span></p>
            <p className="flex justify-between gap-4"><span className="text-muted-foreground">Salidas</span><span className="tabular-nums">{bob(active.outBob)}</span></p>
            <p className="mt-1 flex justify-between gap-4 border-t pt-1"><span className="text-muted-foreground">Neto</span><span className="font-medium tabular-nums">{bob(active.inBob - active.outBob)}</span></p>
          </div>
        )}

        <div className="flex h-44 gap-[2px] pl-16" onMouseLeave={() => setHover(null)} role="img" aria-label="Entradas y salidas de caja del periodo">
          {buckets.map((b, i) => (
            <div
              key={b.key}
              className={cn("flex min-w-0 flex-1 flex-col rounded-[3px]", hover === i && "bg-muted/60")}
              onMouseEnter={() => setHover(i)}
            >
              <div className="flex flex-1 items-end">
                {b.inBob > 0 && (
                  <div className="mx-auto w-full max-w-12 rounded-t-[3px] bg-[var(--cash-in)]" style={{ height: `${(b.inBob / max) * 100}%`, minHeight: 2 }} />
                )}
              </div>
              <div className="h-px w-full bg-border" />
              <div className="flex flex-1 items-start">
                {b.outBob > 0 && (
                  <div className="mx-auto w-full max-w-12 rounded-b-[3px] bg-[var(--cash-out)]" style={{ height: `${(b.outBob / max) * 100}%`, minHeight: 2 }} />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative ml-16 mt-1.5 h-4 text-[11px] text-muted-foreground">
        {ticks.map((t, idx) => (
          <span
            key={t}
            className="absolute whitespace-nowrap"
            style={{
              left: `${((t + 0.5) / buckets.length) * 100}%`,
              transform: idx === 0 && ticks.length > 1 ? "translateX(-25%)" : idx === ticks.length - 1 && ticks.length > 1 ? "translateX(-75%)" : "translateX(-50%)",
            }}
          >
            {buckets[t]?.label}
          </span>
        ))}
      </div>
    </div>
  );
}
