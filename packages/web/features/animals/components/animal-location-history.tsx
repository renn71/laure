"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { listLocationHistory } from "../lib/api";
import type { LocationHistoryEntry } from "../types";

type Props = { farmId: string; animalId: string };

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function AnimalLocationHistory({ farmId, animalId }: Props) {
  const { data = [], isLoading } = useQuery<LocationHistoryEntry[]>({
    queryKey: ["animalLocationHistory", farmId, animalId],
    queryFn: () => listLocationHistory(farmId, animalId),
  });

  if (isLoading) return <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground"><Loader2 className="size-3 animate-spin" /> Cargando historial…</div>;
  if (data.length === 0) return <p className="py-2 text-sm text-muted-foreground">Sin historial de ubicaciones.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="py-1 pr-4 font-medium">Jaula</th>
            <th className="py-1 pr-4 font-medium">Galpón</th>
            <th className="py-1 pr-4 font-medium">Entrada</th>
            <th className="py-1 pr-4 font-medium">Salida</th>
          </tr>
        </thead>
        <tbody>
          {data.map((entry) => (
            <tr key={entry.id} className="border-b last:border-0">
              <td className="py-1.5 pr-4 font-mono text-xs">{entry.pen.code}</td>
              <td className="py-1.5 pr-4">{entry.pen.barn.name}</td>
              <td className="py-1.5 pr-4">{fmt(entry.enteredAt)}</td>
              <td className="py-1.5 pr-4">
                {entry.exitedAt ? fmt(entry.exitedAt) : (
                  <span className="rounded border border-border bg-success-soft px-1.5 py-0.5 text-xs text-success-soft-foreground">Actual</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
