"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck2, Check, ChevronLeft, ChevronRight } from "lucide-react";

import { DataSurface, Panel, SectionHeading, StatusBadge } from "@/components/ds";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/features/access/hooks/use-access";
import { parseDateKey, toDateInput, todayInput } from "@/features/finance/lib/format";
import { useCompleteTask } from "@/features/tasks/components/use-complete-task";
import { listTasks } from "@/features/tasks/lib/api";
import { cn } from "@/lib/utils";
import { buildAgenda, daysUntil, relativeDay, type AgendaItem } from "../lib/agenda";
import { listUpcomingApplications } from "../lib/api";

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];
const longDay = (day: string) => {
  const s = parseDateKey(day).toLocaleDateString("es-BO", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Pendientes y próximas aplicaciones de la granja, compartido por la pestaña y su contador. */
export function useHealthAgenda(farmId: string) {
  const { canAny } = useAccess();
  const canTasks = canAny(["tasks.view"]);
  const pending = useQuery({ queryKey: ["tasks", farmId, "PENDING"], queryFn: () => listTasks(farmId, { status: "PENDING" }), enabled: !!farmId && canTasks });
  const started = useQuery({ queryKey: ["tasks", farmId, "IN_PROGRESS"], queryFn: () => listTasks(farmId, { status: "IN_PROGRESS" }), enabled: !!farmId && canTasks });
  const upcoming = useQuery({ queryKey: ["health-protocols", farmId, "upcoming"], queryFn: () => listUpcomingApplications(farmId), enabled: !!farmId });
  return {
    items: buildAgenda([...(pending.data ?? []), ...(started.data ?? [])], upcoming.data ?? []),
    loading: pending.isLoading || started.isLoading || upcoming.isLoading,
    error: pending.isError || started.isError || upcoming.isError,
  };
}

function MonthCalendar({ items, today, selected, onSelect }: { items: AgendaItem[]; today: string; selected: string | null; onSelect: (day: string | null) => void }) {
  const [month, setMonth] = useState(() => { const d = parseDateKey(today); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [y, m] = [month.getFullYear(), month.getMonth()];
  const lead = (month.getDay() + 6) % 7;
  const total = new Date(y, m + 1, 0).getDate();
  const title = month.toLocaleDateString("es-BO", { month: "long", year: "numeric" });
  const move = (n: number) => setMonth(new Date(y, m + n, 1));

  return (
    <Panel className="lg:sticky lg:top-0">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-brand text-sm font-semibold first-letter:uppercase">{title}</h2>
        <div className="flex">
          <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Mes anterior" onClick={() => move(-1)}><ChevronLeft className="size-4" /></Button>
          <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Mes siguiente" onClick={() => move(1)}><ChevronRight className="size-4" /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d, i) => <span key={i} aria-hidden className="pb-1 text-[11px] font-medium text-muted-foreground">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const day = toDateInput(new Date(y, m, i + 1));
          const list = items.filter((x) => x.day === day);
          const late = day < today && list.length > 0;
          return (
            <button
              key={day}
              type="button"
              disabled={list.length === 0}
              aria-pressed={selected === day}
              aria-label={`${longDay(day)}${list.length ? `, ${list.length} ${list.length === 1 ? "aplicación" : "aplicaciones"}` : ""}`}
              onClick={() => onSelect(selected === day ? null : day)}
              className={cn(
                "relative flex h-10 flex-col items-center justify-center rounded-md text-[13px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                list.length === 0 ? "text-muted-foreground" : "cursor-pointer font-semibold hover:bg-primary/40",
                list.length > 0 && (late ? "bg-danger-soft text-danger-soft-foreground" : list.some((x) => x.task) ? "bg-primary/30" : "bg-muted"),
                day === today && "ring-1 ring-primary-strong",
                selected === day && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {i + 1}
              {list.length > 0 && <span className="text-[10px] font-medium leading-none opacity-80">{list.length}</span>}
            </button>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-danger-soft ring-1 ring-danger-soft-foreground/40" />Vencida</li>
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" />Con tarea</li>
        <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-muted ring-1 ring-border" />Programada</li>
      </ul>
    </Panel>
  );
}

function Rows({ items, today, canComplete, pending, onComplete }: { items: AgendaItem[]; today: string; canComplete: boolean; pending: boolean; onComplete: (i: AgendaItem) => void }) {
  return (
    <DataSurface className="bg-card">
      <ul className="divide-y">
        {items.map((i) => {
          const n = daysUntil(i.day, today);
          const date = parseDateKey(i.day);
          return (
            <li key={i.key} className="flex items-center gap-3.5 px-4 py-3">
              <div className="w-9 shrink-0 text-center" title={longDay(i.day)}>
                <p className="font-brand text-lg font-semibold leading-none tabular-nums">{date.getDate()}</p>
                <p className="mt-1 text-[11px] leading-none text-muted-foreground">{date.toLocaleDateString("es-BO", { month: "short" }).replace(".", "")}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{i.name}</p>
                <p className="text-xs text-muted-foreground">{[i.who, i.product].filter(Boolean).join(" · ")}</p>
                <p className={cn("mt-0.5 text-xs sm:hidden", n < 0 ? "text-danger-soft-foreground" : "text-muted-foreground")}>{relativeDay(n)}</p>
              </div>
              <span className="hidden sm:block"><StatusBadge tone={n < 0 ? "danger" : n === 0 ? "warning" : i.task ? "info" : "neutral"}>{relativeDay(n)}</StatusBadge></span>
              {i.task && canComplete && (
                <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => onComplete(i)} aria-label={`Registrar ${i.name}, ${i.who}`}>
                  <Check className="size-3.5" /> Registrar
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </DataSurface>
  );
}

/** Calendario del mes y, al lado, qué hay que aplicar: vencido, hoy, esta semana y más adelante. */
export function HealthAgenda({ farmId }: { farmId: string }) {
  const { canAny } = useAccess();
  const { items, loading, error } = useHealthAgenda(farmId);
  const { complete, pending, dialog } = useCompleteTask(farmId);
  const [picked, setPicked] = useState<string | null>(null);
  const today = todayInput();
  // Al completar la última de un día, ese día deja de existir y vuelve la lista entera.
  const selected = picked && items.some((i) => i.day === picked) ? picked : null;

  if (loading) return <div className="grid gap-5 lg:grid-cols-[19rem_1fr]"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>;
  if (error) return <p className="py-10 text-center text-sm text-muted-foreground">No se pudo cargar el calendario. Actualiza la página para reintentar.</p>;

  const groups = selected
    ? [{ title: longDay(selected), rows: items.filter((i) => i.day === selected) }]
    : [
        { title: "Vencidas", rows: items.filter((i) => i.day < today) },
        { title: "Hoy", rows: items.filter((i) => i.day === today) },
        { title: "Próximos 7 días", rows: items.filter((i) => { const n = daysUntil(i.day, today); return n > 0 && n <= 7; }) },
        { title: "Más adelante", description: "Fechas calculadas. La tarea se crea 7 días antes.", rows: items.filter((i) => daysUntil(i.day, today) > 7) },
      ].filter((g) => g.rows.length > 0);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[19rem_1fr]">
      <MonthCalendar items={items} today={today} selected={selected} onSelect={setPicked} />
      <div className="flex min-w-0 flex-col gap-5">
        {items.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-lg border bg-card px-4 py-14 text-center">
            <CalendarCheck2 className="size-7 text-muted-foreground" />
            <p className="text-sm font-semibold">Todo al día</p>
            <p className="max-w-sm text-[13px] text-muted-foreground">No hay aplicaciones pendientes ni programadas para los próximos 90 días.</p>
          </div>
        )}
        {groups.map((g) => (
          <section key={g.title} className="flex flex-col gap-2">
            <SectionHeading
              title={<>{g.title} <span className="font-normal text-muted-foreground tabular-nums">{g.rows.length}</span></>}
              description={"description" in g ? g.description : undefined}
              actions={selected ? <Button type="button" variant="ghost" size="sm" onClick={() => setPicked(null)}>Ver todas</Button> : undefined}
            />
            <Rows items={g.rows} today={today} canComplete={canAny(["tasks.complete", "tasks.manage"])} pending={pending} onComplete={(i) => i.task && complete(i.task)} />
          </section>
        ))}
      </div>
      {dialog}
    </div>
  );
}
