"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ListChecks, Plus } from "lucide-react";

import { Can } from "@/components/can";
import { Page, PageHeader } from "@/components/ds";
import { PageTabs } from "@/components/page-tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { todayInput } from "@/features/finance/lib/format";
import { useAuth } from "@/hooks/use-auth";
import { listHealthProtocols, type HealthProtocol } from "../lib/api";
import { HealthAgenda, useHealthAgenda } from "./health-agenda";
import { ProtocolDialog } from "./protocol-dialog";
import { ProtocolList } from "./protocol-list";

export function HealthCalendarPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [editing, setEditing] = useState<HealthProtocol | "new" | null>(null);
  const { items } = useHealthAgenda(farmId);
  const today = todayInput();

  const { data = [], isLoading } = useQuery({
    queryKey: ["health-protocols", farmId],
    queryFn: () => listHealthProtocols(farmId),
    enabled: !!farmId,
  });

  const add = (
    <Can permission="medicine.manage">
      <Button onClick={() => setEditing("new")}><Plus className="size-3.5" /> Nuevo protocolo</Button>
    </Can>
  );

  return (
    <Page>
      <PageHeader title="Calendario sanitario" description="Vacunas y desparasitaciones: qué toca aplicar y cuándo." actions={add} />
      <PageTabs
        tabs={[
          { value: "calendario", label: "Calendario", icon: CalendarClock, count: items.filter((i) => i.day < today).length, tone: "danger", content: <HealthAgenda farmId={farmId} /> },
          {
            value: "protocolos",
            label: "Protocolos",
            icon: ListChecks,
            count: data.length,
            content: isLoading ? (
              <Skeleton className="h-60 w-full" />
            ) : data.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-14 text-center">
                <CalendarClock className="size-7 text-muted-foreground" />
                <div>
                  <p className="text-sm font-semibold">Aún no hay protocolos</p>
                  <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">Carga los que te indicó tu veterinario y las tareas se crean solas cuando se acerca la fecha.</p>
                </div>
                {add}
              </div>
            ) : (
              <ProtocolList farmId={farmId} protocols={data} onEdit={setEditing} />
            ),
          },
        ]}
      />
      {editing && <ProtocolDialog farmId={farmId} protocol={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </Page>
  );
}
