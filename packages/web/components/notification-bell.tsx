"use client";

import { useState } from "react";
import { groupAlerts } from "@greeet/shared/alerts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck } from "lucide-react";
import { useQuery as useAuthQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listAlerts, markAlertRead } from "@/features/observations/lib/api";
import { ALERT_TYPE_LABELS } from "@/features/observations/types";
import type { AlertRow } from "@/features/observations/types";

const SEVERITY_DOT: Record<AlertRow["severity"], string> = {
  HIGH:   "bg-destructive",
  MEDIUM: "bg-warning-soft-foreground",
  LOW:    "bg-muted-foreground/40",
};

/** Cuántos avisos del mismo tipo se ven antes de "Ver más". */
const COLLAPSED = 2;

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `hace ${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h}h`;
  return `hace ${Math.floor(h / 24)}d`;
}

export function NotificationBell() {
  const qc = useQueryClient();

  const { data: me } = useAuthQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;

  const { data: alerts = [] } = useQuery({
    enabled: !!farmId,
    queryKey: ["alerts", farmId],
    queryFn: () => listAlerts(farmId!, false),
    refetchInterval: 60_000,
  });

  const read = useMutation({
    mutationFn: async (rows: AlertRow[]) => {
      await Promise.all(rows.map((a) => markAlertRead(farmId!, a.id)));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts", farmId] }),
  });

  const [expanded, setExpanded] = useState<string[]>([]);
  const unread = alerts.length;
  const groups = groupAlerts(alerts);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative size-8">
          <Bell className="size-4" strokeWidth={1.75} />
          {unread > 0 && (
            <span className="absolute top-0.5 right-0 flex h-3.5 min-w-3.5 items-center justify-center rounded-[2px] bg-primary px-1 text-[9px] font-semibold text-primary-foreground leading-none">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">
            Alertas
            {unread > 0 && <span className="ml-2 text-xs font-normal text-muted-foreground">{unread} sin resolver</span>}
          </p>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-xs text-muted-foreground"
              onClick={() => read.mutate(alerts)}
              disabled={read.isPending}
            >
              <CheckCheck className="size-3.5" />
              Marcar todas
            </Button>
          )}
        </div>

        {alerts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <Bell className="size-7 opacity-30" />
            <p className="text-sm">Sin alertas pendientes</p>
          </div>
        ) : (
          <ScrollArea className="max-h-96">
            <div className="divide-y">
              {groups.map((g) => {
                const open = expanded.includes(g.type);
                const label = ALERT_TYPE_LABELS[g.type] ?? g.type;
                return (
                  <section key={g.type} className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className={`size-2 shrink-0 rounded-full ${SEVERITY_DOT[g.severity]}`} />
                      <p className="min-w-0 flex-1 truncate text-xs font-semibold">
                        {label}
                        {g.items.length > 1 && <span className="ml-1.5 font-normal text-muted-foreground">{g.items.length}</span>}
                      </p>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
                        title={g.items.length > 1 ? `Marcar como leídas: ${label}` : "Marcar como leída"}
                        onClick={() => read.mutate(g.items)}
                        disabled={read.isPending}
                      >
                        {g.items.length > 1 ? <CheckCheck className="size-3.5" /> : <Check className="size-3.5" />}
                      </Button>
                    </div>
                    <ul className="mt-1 space-y-1.5 pl-4">
                      {(open ? g.items : g.items.slice(0, COLLAPSED)).map((a) => (
                        <li key={a.id} className="text-xs leading-snug text-muted-foreground">
                          {a.animal && <span className="font-medium text-foreground">{a.animal.earTag} · </span>}
                          {a.message} <span className="whitespace-nowrap text-[10px]">· {timeAgo(a.createdAt)}</span>
                        </li>
                      ))}
                    </ul>
                    {g.items.length > COLLAPSED && (
                      <button
                        type="button"
                        className="mt-1.5 pl-4 text-xs font-medium text-primary-strong hover:underline"
                        onClick={() => setExpanded((e) => (open ? e.filter((t) => t !== g.type) : [...e, g.type]))}
                      >
                        {open ? "Ver menos" : `Ver ${g.items.length - COLLAPSED} más`}
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </PopoverContent>
    </Popover>
  );
}
