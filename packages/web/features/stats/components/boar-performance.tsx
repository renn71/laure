"use client";

import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/use-auth";
import { getBoarPerformance } from "../lib/api";

function n(v: number | null, suffix = "") {
  return v == null ? "—" : `${v}${suffix}`;
}

export function BoarPerformance() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data, isLoading } = useQuery({
    queryKey: ["boar-performance", farmId],
    queryFn: () => getBoarPerformance(farmId),
    enabled: !!farmId,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Rendimiento por verraco</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading || !data ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Arete</TableHead>
                <TableHead>Línea / raza</TableHead>
                <TableHead className="text-right">Servicios</TableHead>
                <TableHead className="text-right">Partos</TableHead>
                <TableHead className="text-right">% parición</TableHead>
                <TableHead className="text-right">Vivos/parto</TableHead>
                <TableHead className="text-right">Muertos/parto</TableHead>
                <TableHead className="text-right">Destetados</TableHead>
                <TableHead className="text-right">Crías registradas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((b) => (
                <TableRow key={b.boarId} className={b.status === "ALIVE" ? "" : "opacity-60"}>
                  <TableCell className="font-mono">{b.earTag}</TableCell>
                  <TableCell>{[b.line, b.breed].filter(Boolean).join(" · ") || "—"}</TableCell>
                  <TableCell className="text-right">{b.services}</TableCell>
                  <TableCell className="text-right">{b.farrowings}</TableCell>
                  <TableCell className="text-right">{n(b.farrowingRatePct, "%")}</TableCell>
                  <TableCell className="text-right">{n(b.avgBornAlive)}</TableCell>
                  <TableCell className="text-right">{n(b.avgBornDead)}</TableCell>
                  <TableCell className="text-right">{n(b.avgWeaned)}</TableCell>
                  <TableCell className="text-right">{b.registeredOffspring}</TableCell>
                </TableRow>
              ))}
              {data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground">Sin verracos registrados</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
