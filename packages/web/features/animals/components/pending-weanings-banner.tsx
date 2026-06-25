"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import type { PendingWeaning } from "@/features/batches/types";
import {
  daysSince,
  fmtKg,
  lactationDays,
  pendingWeaningQtyLabel,
  pendingWeaningTotalRemaining,
} from "../lib/pending-weaning";

function compactSummary(items: PendingWeaning[]): string {
  return items.map((w) => `${w.mother.earTag} · ${w.remainingCount}`).join("  ·  ");
}

function PendingWeaningItem({ item }: { item: PendingWeaning }) {
  const weaningDays = item.weaningDate ? daysSince(item.weaningDate) : null;
  const lactDays = lactationDays(item.actualFarrowDate, item.weaningDate);
  const weaningWhen =
    weaningDays === null ? "—" : weaningDays === 0 ? "hoy" : `hace ${weaningDays}d`;

  return (
    <div className="border-b border-green-100 last:border-b-0 px-4 py-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-mono font-semibold">{item.mother.earTag}</span>
        <span className="text-muted-foreground text-xs">Ciclo #{item.cycleNumber}</span>
        <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-800">
          {item.remainingCount} sin lote
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{pendingWeaningQtyLabel(item)}</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <span className="text-muted-foreground">Destete</span>
        <span className="font-medium">{weaningWhen}</span>
        {lactDays != null && (
          <>
            <span className="text-muted-foreground">Lactancia</span>
            <span className="font-medium">{lactDays}d</span>
          </>
        )}
        <span className="text-muted-foreground">Nacimiento</span>
        <span className="font-medium">{fmtKg(item.avgBirthWeightKg)}</span>
        <span className="text-muted-foreground">Peso destete</span>
        <span className="font-medium">{fmtKg(item.avgWeaningWeightKg)}</span>
      </div>
      {item.notes ? (
        <p className="text-xs text-muted-foreground line-clamp-2">{item.notes}</p>
      ) : null}
    </div>
  );
}

export function PendingWeaningsBanner({ items }: { items: PendingWeaning[] }) {
  const [expanded, setExpanded] = useState(false);
  if (items.length === 0) return null;

  const total = pendingWeaningTotalRemaining(items);
  const camadasLabel = items.length === 1 ? "1 camada" : `${items.length} camadas`;

  return (
    <div className="rounded-lg border border-green-300 bg-green-50 overflow-hidden dark:bg-green-950/30 dark:border-green-700">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-green-100/60 dark:hover:bg-green-900/30 transition-colors"
      >
        <span className="size-2 shrink-0 rounded-full bg-green-600" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-green-800 dark:text-green-300">
            {total} lechones sin lote
          </p>
          <p className="text-xs text-muted-foreground truncate">
            {camadasLabel} · {compactSummary(items)}
          </p>
        </div>
        {expanded ? (
          <ChevronUp className="size-4 shrink-0 text-green-700" />
        ) : (
          <ChevronDown className="size-4 shrink-0 text-green-700" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-green-200 bg-background dark:border-green-800">
          {items.map((w) => (
            <PendingWeaningItem key={w.id} item={w} />
          ))}
          <p className="border-t border-green-100 bg-green-50/80 px-4 py-2 text-xs text-green-800 dark:bg-green-950/20 dark:text-green-300">
            Haz clic en una jaula vacía para clasificar y crear el lote.
          </p>
        </div>
      )}
    </div>
  );
}
