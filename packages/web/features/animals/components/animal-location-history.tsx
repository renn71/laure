"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Jaula</TableHead>
          <TableHead>Galpón</TableHead>
          <TableHead>Entrada</TableHead>
          <TableHead>Salida</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell className="font-medium">{entry.pen.code}</TableCell>
            <TableCell>{entry.pen.barn.name}</TableCell>
            <TableCell>{fmt(entry.enteredAt)}</TableCell>
            <TableCell>
              {entry.exitedAt ? fmt(entry.exitedAt) : (
                <span className="rounded border border-border bg-success-soft px-1.5 py-0.5 text-xs text-success-soft-foreground">Actual</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
