"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck } from "lucide-react";
import { useQuery as useAuthQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listAlerts, markAlertRead } from "@/features/observations/lib/api";
import { ALERT_SEVERITY_STYLES, ALERT_TYPE_LABELS } from "@/features/observations/types";
import type { AlertRow } from "@/features/observations/types";

const SEVERITY_DOT: Record<AlertRow["severity"], string> = {
  HIGH:   "bg-destructive",
  MEDIUM: "bg-warning-soft-foreground",
  LOW:    "bg-muted-foreground/40",
};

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
    mutationFn: (id: string) => markAlertRead(farmId!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts", farmId] }),
  });

  const readAll = useMutation({
    mutationFn: async () => {
      await Promise.all(alerts.map((a) => markAlertRead(farmId!, a.id)));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts", farmId] }),
  });

  const unread = alerts.length;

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
              onClick={() => readAll.mutate()}
              disabled={readAll.isPending}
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
              {alerts.map((a) => (
                <div key={a.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/40 transition-colors">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[a.severity]}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold leading-snug">{ALERT_TYPE_LABELS[a.type]}</p>
                    <p className="text-xs text-muted-foreground leading-snug mt-0.5 line-clamp-2">{a.message}</p>
                    {a.animal && (
                      <p className="font-mono text-[10px] text-muted-foreground mt-0.5">{a.animal.earTag}</p>
                    )}
                    <p className="text-[10px] text-muted-foreground mt-1">{timeAgo(a.createdAt)}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
                    title="Marcar como leída"
                    onClick={() => read.mutate(a.id)}
                    disabled={read.isPending}
                  >
                    <Check className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </PopoverContent>
    </Popover>
  );
}
