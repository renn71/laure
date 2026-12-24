"use client";

import { matchesSearch } from "@/lib/search";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarRange } from "lucide-react";

import { FilterBar, FilterSelect, Page, PageHeader, SearchField, StatGrid, StatTile, StatusBadge, type Tone, Toolbar } from "@/components/ds";
import { EmptyState } from "@/components/ui/data-table-helpers";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";

import { listServiceGroups, type ServiceGroup } from "../lib/api";

type MotherStatus = ServiceGroup["mothers"][number]["status"];

const STATUS_LABEL: Record<MotherStatus, string> = {
  OPEN: "Abierto",
  GESTATING: "Gestación",
  LACTATING: "Lactancia",
  WEANED: "Destetada",
  FAILED: "Pérdida",
};

const STATUS_TONE: Record<MotherStatus, Tone> = {
  OPEN: "neutral",
  GESTATING: "info",
  LACTATING: "accent",
  WEANED: "success",
  FAILED: "danger",
};

const day = (iso: string) => new Intl.DateTimeFormat("es", { day: "2-digit", month: "short" }).format(new Date(iso));
const n = (v: number | null, suffix = "") => (v == null ? "—" : `${v}${suffix}`);

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function GroupCard({ g }: { g: ServiceGroup }) {
  return (
    <article className="rounded-lg border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-baseline gap-2">
          <h2 className="text-sm font-semibold tabular-nums">{g.code}</h2>
          <span className="text-xs text-muted-foreground">{day(g.startDate)} – {day(g.endDate)}</span>
        </div>
        {g.expectedFarrowFrom && g.gestating > 0 && (
          <StatusBadge tone="info">Primer parto esperado: {day(g.expectedFarrowFrom)}</StatusBadge>
        )}
      </header>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t px-4 py-3 sm:grid-cols-4 lg:grid-cols-7">
        <Metric label="Servidas" value={g.served} />
        <Metric label="Gestando" value={g.gestating} />
        <Metric label="Lactando" value={g.lactating} />
        <Metric label="Pérdidas" value={g.failed} />
        <Metric label="% parición" value={n(g.farrowingRatePct, "%")} />
        <Metric label="Vivos/parto" value={n(g.avgBornAlive)} />
        <Metric label="Destet./parto" value={n(g.avgWeaned)} />
      </div>

      {g.mothers.length > 0 && (
        <footer className="flex flex-wrap gap-1.5 border-t px-4 py-3">
          {g.mothers.map((m) => (
            <span key={m.id} title={STATUS_LABEL[m.status]}>
              <StatusBadge tone={STATUS_TONE[m.status]} className="tabular-nums">{m.earTag}</StatusBadge>
            </span>
          ))}
        </footer>
      )}
    </article>
  );
}

export function ServiceGroupsPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data = [], isLoading } = useQuery({
    queryKey: ["service-groups", farmId],
    queryFn: () => listServiceGroups(farmId),
    enabled: !!farmId,
  });

  const [search, setSearch] = useState("");
  const [stage, setStage] = useState<"gestating" | "lactating" | "">("");
  const clearAll = () => { setSearch(""); setStage(""); };
  const groups = data.filter((g) => (!stage || g[stage] > 0) && matchesSearch(search, g.code, ...g.mothers.map((m) => m.earTag)));

  const totals = data.reduce(
    (acc, g) => ({ served: acc.served + g.served, gestating: acc.gestating + g.gestating, lactating: acc.lactating + g.lactating }),
    { served: 0, gestating: 0, lactating: 0 },
  );

  return (
    <Page>
      <PageHeader
        title="Grupos de servicio"
        description="Madres servidas la misma semana: paren y se destetan juntas. El grupo se asigna al registrar el servicio."
      />

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : data.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="Sin grupos de servicio"
          description="Aún no hay servicios registrados. Los grupos se crean al registrar el primer servicio."
          hasFilters={false}
          onClear={() => {}}
        />
      ) : (
        <>
          <StatGrid>
            <StatTile label="Grupos" value={data.length} />
            <StatTile label="Servidas" value={totals.served} />
            <StatTile label="Gestando" value={totals.gestating} />
            <StatTile label="Lactando" value={totals.lactating} />
          </StatGrid>
          <Toolbar>
            <SearchField value={search} onChange={setSearch} placeholder="Buscar por grupo o arete…" />
            <FilterBar count={stage ? 1 : 0} canClear={!!search.trim() || !!stage} onClear={clearAll}>
              <FilterSelect label="Etapa" allLabel="Todas" value={stage} onChange={setStage} options={[{ value: "gestating", label: "Con gestantes" }, { value: "lactating", label: "Con lactantes" }]} />
            </FilterBar>
          </Toolbar>
          {groups.length === 0 ? (
            <EmptyState icon={CalendarRange} title="Sin resultados" description="" hasFilters onClear={clearAll} />
          ) : (
            <div className="flex flex-col gap-3">
              {groups.map((g) => <GroupCard key={g.id} g={g} />)}
            </div>
          )}
        </>
      )}
    </Page>
  );
}
