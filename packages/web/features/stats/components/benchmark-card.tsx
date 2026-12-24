"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Users } from "lucide-react";

import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { getBenchmark, type BenchmarkKey } from "../lib/api";
import { num, ReportState } from "./report-kit";

const LABELS: Record<BenchmarkKey, { label: string; unit: string }> = {
  avgBornAlive: { label: "Nacidos vivos por parto", unit: "" },
  avgWeaned: { label: "Destetados por parto", unit: "" },
  preWeaningMortalityPct: { label: "Mortalidad antes del destete", unit: "%" },
  avgNonProductiveDays: { label: "Días vacía, del destete al servicio", unit: " d" },
  weanedPerMotherPerYear: { label: "Destetados por madre al año", unit: "" },
};

function Line({ name, value, unit, max, own }: { name: string; value: number | null; unit: string; max: number; own?: boolean }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-[13px]">
      <span className={own ? "font-medium" : "text-muted-foreground"}>{name}</span>
      <span className="h-3" aria-hidden>
        <span className={cn("block h-full rounded-r", own ? "bg-(--viz-1)" : "bg-muted-foreground/45")} style={{ width: `${((value ?? 0) / max) * 100}%` }} />
      </span>
      <span className={cn("text-right tabular-nums", own ? "font-semibold" : "text-muted-foreground")}>{num(value, unit)}</span>
    </div>
  );
}

export function BenchmarkCard() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data, error, refetch } = useQuery({
    queryKey: ["benchmark", farmId],
    queryFn: () => getBenchmark(farmId),
    enabled: !!farmId,
  });
  if (!data || !data.comparable) {
    return (
      <ReportState
        loading={!data} error={error} onRetry={() => void refetch()} icon={Users} title="Todavía no se puede comparar"
        description={data?.reason === "FARM_HAS_FEW_FARROWINGS"
          ? `Registra al menos ${data.minFarrowings} partos para comparar tu granja con las demás.`
          : `Hacen falta ${data?.minFarms ?? "más"} granjas con datos para mostrar un promedio sin exponer a ninguna.`}
      />
    );
  }
  return (
    <>
      <div className="grid gap-3 lg:grid-cols-2">
        {data.metrics.map((m) => {
          const { label, unit } = LABELS[m.key];
          const both = m.farm != null && m.network != null;
          const same = both && m.farm === m.network;
          const better = both && !same && (m.lowerIsBetter ? m.farm! < m.network! : m.farm! > m.network!);
          const Icon = both && m.farm! > m.network! ? ArrowUp : ArrowDown;
          return (
            <section key={m.key} className="rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">{label}</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">{m.lowerIsBetter ? "Menos es mejor" : "Más es mejor"}{m.rank != null ? ` · puesto ${m.rank} de ${data.farmsInNetwork}` : ""}</p>
                </div>
                {both && (
                  <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium", same ? "bg-muted text-muted-foreground" : better ? "bg-success-soft text-success-soft-foreground" : "bg-warning-soft text-warning-soft-foreground")}>
                    {!same && <Icon className="size-3.5" />} {same ? "Igual al promedio" : better ? "Mejor que el promedio" : "Por mejorar"}
                  </span>
                )}
              </div>
              <div className="mt-4 space-y-2">
                <Line own name="Tu granja" value={m.farm} unit={unit} max={Math.max(m.farm ?? 0, m.network ?? 0) || 1} />
                <Line name="Promedio" value={m.network} unit={unit} max={Math.max(m.farm ?? 0, m.network ?? 0) || 1} />
              </div>
            </section>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        El promedio es anónimo, de {data.farmsInNetwork - 1} granjas. Nunca se muestran datos de una granja en particular.
      </p>
    </>
  );
}
