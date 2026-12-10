"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/use-auth";
import { MORTALITY_CAUSE_LABELS, type MortalityCause } from "@/features/animals/lib/api";
import { getMortalityRegister } from "../lib/api";

const causeLabel = (c: string | null) => (c ? MORTALITY_CAUSE_LABELS[c as MortalityCause] ?? c : "Sin causa");

/** Registro de mortalidad: reproductores y lotes juntos, con resumen por causa. */
export function MortalityRegister() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [days, setDays] = useState("90");
  const { data, isLoading } = useQuery({
    queryKey: ["mortality-register", farmId, days],
    queryFn: () => getMortalityRegister(farmId, Number(days)),
    enabled: !!farmId,
  });
  const causes = Object.entries(data?.byCause ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Mortalidad</CardTitle>
        <Select value={days} onValueChange={setDays}>
          <SelectTrigger className="h-8 w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="30">Últimos 30 días</SelectItem>
            <SelectItem value="90">Últimos 90 días</SelectItem>
            <SelectItem value="365">Último año</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading || !data ? (
          <Skeleton className="h-32 w-full" />
        ) : data.totalHeads === 0 ? (
          <p className="text-sm text-muted-foreground">Sin bajas en el período.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg border px-3 py-2"><p className="text-[11px] text-muted-foreground">Total de cabezas</p><p className="text-lg font-semibold tabular-nums">{data.totalHeads}</p></div>
              <div className="rounded-lg border px-3 py-2"><p className="text-[11px] text-muted-foreground">Reproductores</p><p className="text-lg font-semibold tabular-nums">{data.breedingDeaths}</p></div>
              <div className="rounded-lg border px-3 py-2"><p className="text-[11px] text-muted-foreground">En lotes</p><p className="text-lg font-semibold tabular-nums">{data.batchHeads}</p></div>
              <div className="rounded-lg border px-3 py-2"><p className="text-[11px] text-muted-foreground">Lechones en lactancia</p><p className="text-lg font-semibold tabular-nums">{data.litterHeads ?? 0}</p></div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {causes.map(([c, n]) => (
                <span key={c} className="rounded-full border px-2.5 py-1">
                  {causeLabel(c === "UNKNOWN" ? null : c)}: <b className="tabular-nums">{n}</b> ({Math.round((n / data.totalHeads) * 100)}%)
                </span>
              ))}
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Animal / lote</TableHead>
                    <TableHead className="text-right">Cabezas</TableHead>
                    <TableHead>Causa</TableHead>
                    <TableHead>Notas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.entries.slice(0, 100).map((e, i) => (
                    <TableRow key={i}>
                      <TableCell className="whitespace-nowrap">{new Date(e.date).toLocaleDateString("es-BO")}</TableCell>
                      <TableCell className="font-mono">{e.kind === "BATCH" ? e.batch?.code ?? "—" : e.kind === "LITTER" ? `Camada de ${e.animal?.earTag ?? "—"}` : e.animal?.earTag ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{e.heads}</TableCell>
                      <TableCell>{causeLabel(e.cause)}</TableCell>
                      <TableCell className="max-w-56 truncate text-muted-foreground">{e.notes ?? ""}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
