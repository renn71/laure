"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { downloadFarmCsv, getHerdReport } from "../lib/api";

const previousMonth = () => {
  const d = new Date();
  d.setDate(0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const ROWS = [
  ["opening", "Existencia inicial"],
  ["births", "Nacimientos"],
  ["purchases", "Compras"],
  ["registrations", "Otras altas"],
  ["deaths", "Muertes"],
  ["sales", "Ventas"],
  ["culls", "Otras bajas"],
  ["closing", "Existencia final"],
] as const;

export function SenasagReportsPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [month, setMonth] = useState(previousMonth);
  const { data, error } = useQuery({
    queryKey: ["herd-report", farmId, month],
    queryFn: () => getHerdReport(farmId, month),
    enabled: !!farmId && /^\d{4}-\d{2}$/.test(month),
  });
  const download = (path: string, name: string) => downloadFarmCsv(farmId, path, name).catch((e: Error) => toast.error(e.message));

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Altas y bajas del mes</CardTitle>
          <CardDescription>
            Para la actualización mensual de población ante SENASAG. Se calcula con lo registrado en el sistema: revísalo antes de
            presentarlo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="space-y-1.5">
              <Label>Mes</Label>
              <Input type="month" className="w-48" value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>
            <Button variant="outline" onClick={() => download(`/senasag/herd-report.csv?month=${month}`, `altas_bajas_${month}.csv`)}>
              <Download className="size-4" /> CSV
            </Button>
          </div>
          {error ? <p className="text-sm text-destructive">{(error as Error).message}</p> : null}
          {data && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {ROWS.map(([k, label]) => (
                <div key={k} className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="font-brand text-xl font-semibold tabular-nums">{data[k]}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Libros del último año</CardTitle>
          <CardDescription>Tratamientos con su período de retiro, y servicios numerados.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => download("/senasag/sanitary-book.csv", "libro_sanitario.csv")}>
            <Download className="size-4" /> Libro sanitario
          </Button>
          <Button variant="outline" onClick={() => download("/senasag/service-register.csv", "registro_servicios.csv")}>
            <Download className="size-4" /> Registro de servicios
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
