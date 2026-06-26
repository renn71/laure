"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Baby, Heart, Loader2, Package, Skull, Users } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import type { MeResponse } from "@/features/auth/types";
import { getFarmStats } from "@/features/stats/lib/api";

async function fetchMe(): Promise<MeResponse> {
  const res = await apiFetch("/auth/me");
  if (!res.ok) throw new Error("No autorizado");
  return res.json() as Promise<MeResponse>;
}

function KpiCard({
  title,
  value,
  sub,
  icon: Icon,
  accent,
  loading,
}: {
  title: string;
  value: number | string;
  sub?: string;
  icon: React.ElementType;
  accent?: string;
  loading?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${accent ?? "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent className="px-4 pb-4">
        {loading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <>
            <p className={`text-2xl font-bold ${accent ?? ""}`}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardHomePage() {
  const router = useRouter();
  const { data, error, isLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = data?.activeFarmId ?? "";

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["stats", farmId],
    queryFn: () => getFarmStats(farmId),
    enabled: !!farmId,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  if (isLoading)
    return (
      <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
        <Loader2 className="size-5 animate-spin" /> Cargando…
      </div>
    );

  if (error || !data) {
    router.replace("/login");
    return null;
  }

  const loading = statsLoading;
  const s = stats;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground text-sm">
          Hola, {data.firstName} · {data.activeFarm ? data.activeFarm.name : "sin granja activa"}
        </p>
      </div>

      {data.activeFarmId && (
        <>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Reproductoras</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard
                title="Madres totales"
                value={s?.animals.totalMothers ?? 0}
                icon={Heart}
                accent="text-rose-500"
                loading={loading}
              />
              <KpiCard
                title="Gestantes"
                value={s?.animals.gestating ?? 0}
                sub="En gestación"
                icon={Baby}
                accent="text-purple-500"
                loading={loading}
              />
              <KpiCard
                title="Lactando"
                value={s?.animals.lactating ?? 0}
                sub="En maternidad"
                icon={Heart}
                loading={loading}
              />
              <KpiCard
                title="Abiertas"
                value={s?.animals.open ?? 0}
                sub="Sin ciclo activo"
                icon={Users}
                loading={loading}
              />
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Lotes activos</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard
                title="Total lotes"
                value={s?.batches.total ?? 0}
                icon={Package}
                loading={loading}
              />
              <KpiCard
                title="Cría (nursery)"
                value={s?.batches.nursery ?? 0}
                icon={Package}
                loading={loading}
              />
              <KpiCard
                title="Recría"
                value={s?.batches.rearing ?? 0}
                icon={Package}
                loading={loading}
              />
              <KpiCard
                title="Engorde"
                value={s?.batches.finishing ?? 0}
                icon={Package}
                loading={loading}
              />
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Estado</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard
                title="Alertas pendientes"
                value={s?.alerts.unread ?? 0}
                sub="Sin leer"
                icon={AlertTriangle}
                accent={s && s.alerts.unread > 0 ? "text-destructive" : undefined}
                loading={loading}
              />
              <KpiCard
                title="Bajas (30 días)"
                value={s?.mortality.last30d ?? 0}
                icon={Skull}
                accent={s && s.mortality.last30d > 0 ? "text-slate-600" : undefined}
                loading={loading}
              />
              <KpiCard
                title="Verracos"
                value={s?.animals.totalBoars ?? 0}
                icon={Heart}
                loading={loading}
              />
            </div>
          </div>
        </>
      )}

      {data.platformLevel === "superadmin" && (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950">
          <CardContent className="p-4 text-sm text-amber-900 dark:text-amber-100">
            SuperAdmin plataforma: crea granjas vía <code>/admin/farms</code> y gestiona usuarios en{" "}
            <a className="font-medium underline" href="/users">/users</a>.
            {" "}{data.memberships?.length ?? 0} membresía(s).
          </CardContent>
        </Card>
      )}

      {!data.activeFarmId && (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">
            <p>No tienes una granja activa seleccionada.</p>
            <Badge variant="outline" className="mt-2">Sin granja activa</Badge>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
