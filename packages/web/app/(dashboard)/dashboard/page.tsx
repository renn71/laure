"use client";

import { fmtQty } from "@/lib/format";
import { LoginRedirect } from "@/components/login-redirect";
import Link from "next/link";
import { AccessLink } from "@/components/access-link";
import { useQuery } from "@tanstack/react-query";
import {
  AlarmClock, AlertTriangle, ArrowRight, Baby, Banknote, Boxes, ClipboardList, HandCoins, Heart, Loader2,
  PackageMinus, PiggyBank, Receipt, Skull, TrendingUp,
} from "lucide-react";

import {
  Page, PageHeader, Panel, StatGrid, StatTile, StatusBadge, TONE_TEXT, type Tone,
} from "@/components/ds";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { canMe } from "@/features/access/lib/can";
import { GettingStartedCard } from "@/features/access/components/getting-started-card";
import { useAccess } from "@/features/access/hooks/use-access";
import type { MeResponse } from "@/features/auth/types";
import { listBatches } from "@/features/batches/lib/api";
import { listPendingWeanings } from "@/features/batches/lib/api";
import { fetchOverview } from "@/features/finance/lib/api";
import { bob, shortDate } from "@/features/finance/lib/format";
import { listInventory } from "@/features/inventory/lib/api";
import { groupAlerts } from "@greeet/shared/alerts";
import { listAlerts } from "@/features/observations/lib/api";
import { ALERT_TYPE_LABELS, type AlertSeverity } from "@/features/observations/types";
import { getFarmStats } from "@/features/stats/lib/api";
import { fetchTaskSummary, listTasks, TASK_PRIORITY_LABELS, type TaskPriority } from "@/features/tasks/lib/api";

async function fetchMe(): Promise<MeResponse> {
  const res = await apiFetch("/auth/me");
  if (!res.ok) throw new Error("No autorizado");
  return res.json() as Promise<MeResponse>;
}

const SEVERITY_TONE: Record<AlertSeverity, Tone> = { HIGH: "danger", MEDIUM: "warning", LOW: "neutral" };
const SEVERITY_LABEL: Record<AlertSeverity, string> = { HIGH: "Alta", MEDIUM: "Media", LOW: "Baja" };
const PRIORITY_TONE: Record<TaskPriority, Tone> = { LOW: "neutral", NORMAL: "info", HIGH: "warning", URGENT: "danger" };

// ── Piezas ────────────────────────────────────────────────────────────────────

/** Barra horizontal con segmentos proporcionales + leyenda. */
function SplitBar({ items }: { items: Array<{ label: string; value: number; tone: Tone }> }) {
  const total = items.reduce((a, i) => a + i.value, 0);
  const BAR: Record<Tone, string> = {
    neutral: "bg-muted-foreground/30",
    success: "bg-success-soft-foreground/70",
    warning: "bg-warning-soft-foreground/70",
    danger: "bg-danger-soft-foreground/70",
    info: "bg-info-soft-foreground/70",
    accent: "bg-accent-soft-foreground/70",
  };
  return (
    <div className="space-y-3">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
        {total > 0 &&
          items.filter((i) => i.value > 0).map((i) => (
            <div key={i.label} className={BAR[i.tone]} style={{ width: `${(i.value / total) * 100}%` }} title={`${i.label}: ${i.value}`} />
          ))}
      </div>
      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {items.map((i) => (
          <li key={i.label} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className={cn("size-2 rounded-full", BAR[i.tone])} />
              {i.label}
            </span>
            <span className="font-semibold tabular-nums">
              {i.value}
              {total > 0 && <span className="ml-1 font-normal text-muted-foreground">{Math.round((i.value / total) * 100)}%</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListRow({ href, children, right }: { href?: string; children: React.ReactNode; right?: React.ReactNode }) {
  const body = (
    <div className="flex items-center justify-between gap-3 px-1 py-2">
      <div className="min-w-0 flex-1">{children}</div>
      {right}
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-md transition-colors hover:bg-muted/50">{body}</Link>
  ) : (
    body
  );
}

function PanelLink({ href, label }: { href: string; label: string }) {
  return (
    <AccessLink href={href} className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground">
      {label}
      <ArrowRight className="size-3" />
    </AccessLink>
  );
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-xs text-muted-foreground">{children}</p>;
}

function PanelSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
    </div>
  );
}

// ── Página ────────────────────────────────────────────────────────────────────

export default function DashboardHomePage() {
  const { data: me, error, isLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? "";

  const { isAdmin } = useAccess();
  const can = (perm: string) => canMe(me, perm);
  const seeAnimals = can("animals.mothers.view");
  const seeBatches = can("batches.lots.view");
  const seeTasks = can("tasks.list.view");
  const seeFinance = can("finance.overview.view");
  const seeInventory = can("medicine.items.view") || can("warehouse.stock.view");
  const seeAlerts = can("observations.notes.view");

  const on = !!farmId;
  const stats = useQuery({ queryKey: ["stats", farmId], queryFn: () => getFarmStats(farmId), enabled: on, staleTime: 60_000, refetchInterval: 60_000 });
  const batches = useQuery({ queryKey: ["batches", farmId, "ACTIVE"], queryFn: () => listBatches(farmId, { status: "ACTIVE" }), enabled: on && seeBatches, staleTime: 60_000 });
  const weanings = useQuery({ queryKey: ["pending-weanings", farmId], queryFn: () => listPendingWeanings(farmId), enabled: on && seeBatches, staleTime: 60_000 });
  const alerts = useQuery({ queryKey: ["alerts", farmId], queryFn: () => listAlerts(farmId, false), enabled: on && seeAlerts, staleTime: 30_000 });
  const taskSummary = useQuery({ queryKey: ["task-summary", farmId], queryFn: () => fetchTaskSummary(farmId), enabled: on && seeTasks, staleTime: 60_000 });
  const tasks = useQuery({ queryKey: ["tasks", farmId, "PENDING"], queryFn: () => listTasks(farmId, { status: "PENDING" }), enabled: on && seeTasks, staleTime: 60_000 });
  const inventory = useQuery({ queryKey: ["inventory", farmId], queryFn: () => listInventory(farmId), enabled: on && seeInventory, staleTime: 60_000 });
  const finance = useQuery({ queryKey: ["finance-overview", farmId], queryFn: () => fetchOverview(farmId), enabled: on && seeFinance, staleTime: 60_000 });

  if (isLoading)
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" /> Cargando…
      </div>
    );

  if (error || !me) return <LoginRedirect />;

  const s = stats.data;
  const loadingStats = stats.isLoading;

  const animalsInBatches = (batches.data ?? []).reduce((a, b) => a + b.currentQuantity, 0);
  const lowStock = (inventory.data ?? []).filter((i) => i.minStock != null && i.stock <= i.minStock);
  const upcomingTasks = [...(tasks.data ?? [])]
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"))
    .slice(0, 6);
  const topAlerts = groupAlerts(alerts.data ?? []).slice(0, 6);
  const pendingWeanings = weanings.data?.filter((w) => w.remainingCount > 0) ?? [];

  const today = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  if (!me.activeFarmId) {
    return (
      <Page>
        <PageHeader title="Dashboard" description={`Hola, ${me.firstName}`} />
        <div className="rounded-lg border border-dashed py-14 text-center">
          <p className="text-sm font-medium">Sin granja activa</p>
          <p className="mt-1 text-xs text-muted-foreground">Selecciona una granja desde el menú lateral para ver su resumen.</p>
          {me.platformLevel === "superadmin" && (
            <p className="mt-3 text-xs text-muted-foreground">
              Como superadmin puedes crear granjas desde <Link className="underline" href="/plataforma">Plataforma</Link>.
            </p>
          )}
        </div>
      </Page>
    );
  }

  const attentionCount =
    (taskSummary.data?.overdue ?? 0) + pendingWeanings.length + lowStock.length + (s?.alerts.unread ?? 0);

  return (
    <Page className="gap-5">
      <PageHeader
        title={`Hola, ${me.firstName}`}
        description={
          <>
            <span className="inline-block first-letter:uppercase">{today}</span> · {me.activeFarm?.name ?? "Granja"}
            {attentionCount > 0 ? ` · ${attentionCount} cosas requieren atención` : " · todo al día"}
          </>
        }
        actions={
          <>
            {seeTasks && (
              <Link href="/tareas" className="inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[13px] font-medium transition-colors hover:bg-accent">
                <ClipboardList className="size-3.5" /> Tareas
              </Link>
            )}
            {seeAnimals && (
              <Link href="/animales" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary-hover">
                <Heart className="size-3.5" /> Animales
              </Link>
            )}
          </>
        }
      />

      {isAdmin && <GettingStartedCard farmId={farmId} />}

      {/* KPIs principales */}
      <StatGrid>
        {loadingStats ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[84px] w-full" />)
        ) : (
          <>
            {s?.animals && <StatTile label="Madres" value={s.animals.totalMothers} hint={`${s.animals.totalBoars} verracos`} icon={Heart} />}
            {seeBatches && <StatTile
              label="Animales en lotes"
              value={animalsInBatches}
              hint={`${s?.batches?.total ?? 0} lotes activos`}
              icon={Boxes}
              tone="info"
            />}
            <StatTile
              label="Alertas sin leer"
              value={s?.alerts.unread ?? 0}
              hint={(s?.alerts.unread ?? 0) > 0 ? "Revisa la campana" : "Sin pendientes"}
              icon={AlertTriangle}
              tone={(s?.alerts.unread ?? 0) > 0 ? "danger" : undefined}
            />
            {s?.mortality && <StatTile
              label="Bajas (30 días)"
              value={s.mortality.last30d}
              hint="Muertes registradas"
              icon={Skull}
              tone={s.mortality.last30d > 0 ? "warning" : undefined}
            />}
          </>
        )}
      </StatGrid>

      {/* Finanzas del mes */}
      {seeFinance && (
        <section className="space-y-2">
          <div className="flex items-end justify-between">
            <h2 className="text-sm font-semibold">Finanzas del mes</h2>
            <PanelLink href="/finanzas" label="Ver finanzas" />
          </div>
          {finance.isLoading ? (
            <StatGrid>{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[84px] w-full" />)}</StatGrid>
          ) : finance.data ? (
            <StatGrid>
              <StatTile label="Efectivo disponible" value={bob(finance.data.cashBob)} icon={Banknote} tone="success" />
              <StatTile label="Por cobrar" value={bob(finance.data.receivableBob)} icon={HandCoins} tone="info" />
              <StatTile label="Por pagar" value={bob(finance.data.payableBob)} icon={Receipt} tone={finance.data.payableBob > 0 ? "warning" : undefined} />
              <StatTile
                label="Utilidad neta"
                value={bob(finance.data.netProfitBob)}
                hint={`Margen ${finance.data.netMarginPct.toFixed(1)}% · ${finance.data.headsSold} cabezas vendidas`}
                icon={finance.data.netProfitBob >= 0 ? TrendingUp : PiggyBank}
                tone={finance.data.netProfitBob >= 0 ? "success" : "danger"}
              />
            </StatGrid>
          ) : null}
        </section>
      )}

      {/* Distribución del plantel */}
      {(loadingStats || s?.animals || s?.batches) && <div className="grid gap-4 lg:grid-cols-2">
        {(loadingStats || s?.animals) && <Panel
          title="Ciclo reproductivo"
          description="Estado de las madres de la granja"
          actions={seeAnimals ? <PanelLink href="/animales" label="Animales" /> : undefined}
        >
          {loadingStats ? (
            <PanelSkeleton rows={2} />
          ) : (
            <SplitBar
              items={[
                { label: "Gestantes", value: s?.animals?.gestating ?? 0, tone: "info" },
                { label: "Lactando", value: s?.animals?.lactating ?? 0, tone: "accent" },
                { label: "Abiertas", value: s?.animals?.open ?? 0, tone: "neutral" },
              ]}
            />
          )}
        </Panel>}
        {(loadingStats || s?.batches) && <Panel
          title="Lotes por fase"
          description="Lotes activos según etapa productiva"
          actions={seeBatches ? <PanelLink href="/lotes" label="Lotes" /> : undefined}
        >
          {loadingStats ? (
            <PanelSkeleton rows={2} />
          ) : (
            <SplitBar
              items={[
                { label: "Cría", value: s?.batches?.nursery ?? 0, tone: "success" },
                { label: "Recría", value: s?.batches?.rearing ?? 0, tone: "warning" },
                ...(s?.batches?.growing ? [{ label: "Crecimiento", value: s.batches.growing, tone: "warning" as const }] : []),
                { label: "Engorde", value: s?.batches?.finishing ?? 0, tone: "info" },
              ]}
            />
          )}
        </Panel>}
      </div>}

      {/* Requiere atención + alertas */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Requiere atención" description="Lo que conviene resolver hoy">
          <ul className="divide-y">
            {seeTasks && (
              <>
                <ListRow
                  href="/tareas"
                  right={<StatusBadge tone={(taskSummary.data?.overdue ?? 0) > 0 ? "danger" : "neutral"}>{taskSummary.data?.overdue ?? 0}</StatusBadge>}
                >
                  <span className="flex items-center gap-2 text-[13px]"><AlarmClock className="size-3.5 text-muted-foreground" />Tareas vencidas</span>
                </ListRow>
                <ListRow
                  href="/tareas"
                  right={<StatusBadge tone={(taskSummary.data?.today ?? 0) > 0 ? "warning" : "neutral"}>{taskSummary.data?.today ?? 0}</StatusBadge>}
                >
                  <span className="flex items-center gap-2 text-[13px]"><ClipboardList className="size-3.5 text-muted-foreground" />Tareas para hoy</span>
                </ListRow>
              </>
            )}
            {seeBatches && (
              <ListRow
                href="/lotes"
                right={<StatusBadge tone={pendingWeanings.length > 0 ? "accent" : "neutral"}>{pendingWeanings.length}</StatusBadge>}
              >
                <span className="flex items-center gap-2 text-[13px]"><Baby className="size-3.5 text-muted-foreground" />Destetes pendientes de asignar a lote</span>
              </ListRow>
            )}
            {seeInventory && (
              <ListRow
                href={can("warehouse.stock.view") ? "/almacen/existencias" : "/medicina"}
                right={<StatusBadge tone={lowStock.length > 0 ? "warning" : "neutral"}>{lowStock.length}</StatusBadge>}
              >
                <span className="flex items-center gap-2 text-[13px]"><PackageMinus className="size-3.5 text-muted-foreground" />Insumos con stock bajo</span>
              </ListRow>
            )}
          </ul>
          {seeInventory && lowStock.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5 border-t pt-3">
              {lowStock.slice(0, 8).map((i) => (
                <StatusBadge key={i.id} tone={i.stock === 0 ? "danger" : "warning"}>
                  {i.name} · {fmtQty(i.stock)} {i.unit}
                </StatusBadge>
              ))}
            </div>
          )}
        </Panel>

        {seeAlerts && (
          <Panel title="Alertas recientes" actions={<PanelLink href="/observaciones" label="Observaciones" />}>
            {alerts.isLoading ? (
              <PanelSkeleton />
            ) : topAlerts.length === 0 ? (
              <EmptyLine>Sin alertas pendientes.</EmptyLine>
            ) : (
              <ul className="divide-y">
                {topAlerts.map(({ type, severity, items: [first, ...rest] }) => (
                  <ListRow key={type} right={<StatusBadge tone={SEVERITY_TONE[severity]}>{SEVERITY_LABEL[severity]}</StatusBadge>}>
                    <p className="truncate text-[13px]">
                      {ALERT_TYPE_LABELS[type] ?? type}
                      {rest.length > 0 && <span className="ml-1.5 text-muted-foreground">{rest.length + 1}</span>}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {first.animal ? `${first.animal.earTag}: ` : first.pen ? `Jaula ${first.pen.code}: ` : ""}
                      {first.message}
                      {rest.length > 0 ? ` y ${rest.length} más` : ""}
                    </p>
                  </ListRow>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>

      {/* Tareas próximas */}
      {seeTasks && (
        <Panel title="Próximas tareas" description="Pendientes ordenadas por fecha de vencimiento" actions={<PanelLink href="/tareas" label="Todas las tareas" />}>
          {tasks.isLoading ? (
            <PanelSkeleton />
          ) : upcomingTasks.length === 0 ? (
            <EmptyLine>No hay tareas pendientes.</EmptyLine>
          ) : (
            <ul className="divide-y">
              {upcomingTasks.map((t) => {
                const overdue = !!t.dueDate && new Date(t.dueDate) < new Date();
                return (
                  <ListRow
                    key={t.id}
                    href="/tareas"
                    right={
                      <div className="flex items-center gap-3">
                        <span className={cn("hidden whitespace-nowrap text-xs tabular-nums sm:inline", overdue ? TONE_TEXT.danger : "text-muted-foreground")}>
                          {shortDate(t.dueDate)}
                        </span>
                        <StatusBadge tone={PRIORITY_TONE[t.priority]}>{TASK_PRIORITY_LABELS[t.priority]}</StatusBadge>
                      </div>
                    }
                  >
                    <p className="truncate text-[13px] font-medium">{t.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {t.assignedTo ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}` : "Sin asignar"}
                      {t.batch ? ` · Lote ${t.batch.code}` : ""}
                      {t.pen ? ` · Jaula ${t.pen.code}` : ""}
                    </p>
                  </ListRow>
                );
              })}
            </ul>
          )}
        </Panel>
      )}
    </Page>
  );
}
