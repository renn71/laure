"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { singleBarnPlan } from "@greeet/shared/site-plan/auto-plan";

import { Button } from "@/components/ui/button";
import { FloatingCard, PlanView3D } from "@/features/site-plan/components/plan-view-3d";
import type { ExpandedBarn } from "@/features/site-plan/lib/pen-layout";
import type { BarnLayout } from "@/features/site-plan/types";

import { ISO_COLOR, ISO_STATUS, type IsoPenInput } from "../lib/iso";

const NONE: ReadonlySet<string> = new Set();

/** Un solo galpón en 3D, abierto, con sus animales. Misma escena que el plano de la granja. */
export function Barn3D({
  barn,
  pens,
  onPenClick,
}: {
  barn: { id: string; name?: string | null; code: string; rows: number; cols: number; layout?: BarnLayout | null };
  pens: Array<IsoPenInput & { heads?: number; weightKg?: number | null }>;
  onPenClick: (penId: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const plan = useMemo(() => singleBarnPlan({ id: barn.id, label: barn.name ?? barn.code, rows: barn.rows, cols: barn.cols, layout: barn.layout }), [barn]);
  const itemId = plan.items[0].id;
  // La lista de jaulas llega nueva en cada render; se compara por contenido para no rearmar la escena sin motivo.
  const pensKey = JSON.stringify(pens);
  const interiors = useMemo<ExpandedBarn[]>(
    () => [{ itemId, rows: barn.rows, cols: barn.cols, layout: barn.layout ?? null, pens: (JSON.parse(pensKey) as typeof pens).map((p) => ({ ...p, status: p.kind })) }],
    [itemId, barn, pensKey],
  );
  const openIds = useMemo(() => new Set([itemId]), [itemId]);
  const selected = pens.find((p) => p.id === selectedId) ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelectedId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const idle = selected?.kind === "empty" || selected?.kind === "maintenance";
  return (
    <PlanView3D
      plan={plan}
      interiors={interiors}
      openIds={openIds}
      selectedId={null}
      highlightIds={NONE}
      onSelect={() => setSelectedId(null)}
      onPenSelect={setSelectedId}
      selectedPenId={selectedId}
      frameId={itemId}
      homeLabel="Ver todo el galpón"
      penCard={
        selected ? (
          <FloatingCard
            swatch={ISO_COLOR[selected.kind]}
            title={idle ? `Jaula ${selected.code}` : selected.label}
            subtitle={
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full px-2 py-0.5 font-semibold text-slate-900" style={{ background: ISO_COLOR[selected.kind] }}>{ISO_STATUS[selected.kind]}</span>
                {!idle && <>Jaula {selected.code}</>}
                {selected.sub && selected.sub !== selected.code ? ` · ${selected.sub}` : ""}
              </span>
            }
            onClose={() => setSelectedId(null)}
          >
            {selected.action && (
              <Button size="sm" onClick={() => onPenClick(selected.id)}>{selected.action} <ChevronRight className="size-3.5" /></Button>
            )}
          </FloatingCard>
        ) : undefined
      }
      className="h-[calc(100svh-19rem)] min-h-[420px]"
    />
  );
}
