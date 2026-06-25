"use client";

import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ClipboardList, Loader2, Plus, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { fetchMe } from "@/features/auth/lib/fetch-me";
import { ALERT_SEVERITY_STYLES, ALERT_TYPE_LABELS, OBSERVATION_TYPE_LABELS, OBSERVATION_TYPES } from "../types";
import type { ObservationRow, ObservationType } from "../types";
import { deleteObservation, listAlerts, listObservations, markAlertRead } from "../lib/api";
import { CreateObservationDialog } from "./create-observation-dialog";

const TYPE_VARIANT: Record<ObservationType, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  GENERAL: "outline", DEATH: "destructive", DISEASE: "secondary", BEHAVIOR: "default", FEEDING: "success",
};

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

export function ObservationsPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const isAdmin = !!me && (me.platformLevel === "superadmin" || (!!farmId && me.memberships.some((m) => m.farmId === farmId && m.role === "FARM_ADMIN")));

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<ObservationType[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: observations = [], isLoading: obsLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["observations", farmId],
    queryFn: () => listObservations(farmId!),
  });

  const { data: alerts = [] } = useQuery({
    enabled: !!farmId,
    queryKey: ["alerts", farmId],
    queryFn: () => listAlerts(farmId!, false),
  });

  const delObs = useMutation({
    mutationFn: (id: string) => deleteObservation(farmId!, id),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["observations", farmId] }); toast.success("Observación eliminada"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const readAlert = useMutation({
    mutationFn: (id: string) => markAlertRead(farmId!, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["alerts", farmId] }),
  });

  const filtered = useMemo(() => {
    let rows = observations;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((o) => (o.animal?.earTag ?? "").toLowerCase().includes(q) || (o.pen?.code ?? "").toLowerCase().includes(q) || (o.notes ?? "").toLowerCase().includes(q));
    }
    if (filterTypes.length > 0) rows = rows.filter((o) => filterTypes.includes(o.type));
    return rows;
  }, [observations, search, filterTypes]);

  const columns = useMemo<ColumnDef<ObservationRow>[]>(() => {
    const base: ColumnDef<ObservationRow>[] = [
      {
        accessorKey: "type",
        header: ({ column }) => <SortableHeader column={column} title="Tipo" />,
        cell: ({ row }) => <Badge variant={TYPE_VARIANT[row.original.type]}>{OBSERVATION_TYPE_LABELS[row.original.type]}</Badge>,
      },
      {
        id: "animal", accessorFn: (r) => r.animal?.earTag ?? "",
        header: ({ column }) => <SortableHeader column={column} title="Animal" />,
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.animal?.earTag ?? <span className="text-muted-foreground">—</span>}</span>,
      },
      {
        id: "pen", header: "Jaula", enableSorting: false,
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.pen?.code ?? <span className="text-muted-foreground">—</span>}</span>,
      },
      {
        accessorKey: "notes", header: "Notas", enableSorting: false,
        cell: ({ row }) => <span className="max-w-[220px] truncate text-muted-foreground text-sm block">{row.original.notes ?? "—"}</span>,
      },
      {
        accessorKey: "recordedAt",
        header: ({ column }) => <SortableHeader column={column} title="Fecha" />,
        cell: ({ row }) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(row.original.recordedAt)}</span>,
      },
    ];
    if (isAdmin) {
      base.push({
        id: "actions", header: "", enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => delObs.mutate(row.original.id)} disabled={delObs.isPending}>
              <Trash2 className="size-3.5 text-destructive" />
            </Button>
          </div>
        ),
      });
    }
    return base;
  }, [isAdmin, delObs]);

  const table = useReactTable({
    data: filtered, columns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const activeFilterCount = filterTypes.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0;
  function clearAll() { setSearch(""); setFilterTypes([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  if (meLoading) return null;
  if (!me) { router.push("/login"); return null; }
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Observaciones</h1>
          <p className="text-sm text-muted-foreground">{observations.length} registros</p>
        </div>
        {isAdmin && <CreateObservationDialog farmId={farmId} />}
      </div>

      {alerts.length > 0 && (
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-sm font-medium text-amber-700"><Bell className="size-4" /> {alerts.length} alerta{alerts.length > 1 ? "s" : ""} sin resolver</p>
          <div className="space-y-1">
            {alerts.map((a) => (
              <div key={a.id} className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${ALERT_SEVERITY_STYLES[a.severity]}`}>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{ALERT_TYPE_LABELS[a.type]}</span>
                  <span>— {a.message}</span>
                  {a.animal && <span className="font-mono text-xs">({a.animal.earTag})</span>}
                </div>
                <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => readAlert.mutate(a.id)}>Marcar leída</Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input placeholder="Buscar por animal, jaula, notas…" value={search} onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="pl-8" />
          {search && <button type="button" onClick={() => { setSearch(""); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(true)} className="shrink-0">
          <SlidersHorizontal className="mr-1.5 size-4" />Filtros
          {activeFilterCount > 0 && <span className="ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">{activeFilterCount}</span>}
        </Button>
        {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearAll} className="text-muted-foreground shrink-0"><X className="mr-1 size-3.5" /> Limpiar</Button>}
      </div>

      {obsLoading ? (
        <TableSkeleton cols={columns.length} />
      ) : table.getRowModel().rows.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Sin observaciones"
          description="Las observaciones registradas sobre animales y jaulas aparecerán aquí."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={isAdmin && <CreateObservationDialog farmId={farmId} />}
        />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>{hg.headers.map((h) => <TableHead key={h.id}>{h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}</TableHead>)}</TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {!obsLoading && filtered.length > 0 && (
        <PaginationControls
          pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
          pageCount={table.getPageCount()} filteredCount={filtered.length}
          onPageChange={(p) => setPagination((prev) => ({ ...prev, pageIndex: p }))}
          onPageSizeChange={(s) => setPagination({ pageIndex: 0, pageSize: s })}
        />
      )}

      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Tipo de observación</Label>
              <div className="space-y-1">
                {OBSERVATION_TYPES.map((type) => (
                  <div key={type} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`ot-${type}`} checked={filterTypes.includes(type)} onCheckedChange={() => { setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`ot-${type}`} className="cursor-pointer"><Badge variant={TYPE_VARIANT[type]}>{OBSERVATION_TYPE_LABELS[type]}</Badge></Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => { setFilterTypes([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="w-full">Limpiar filtros</Button>
            <DrawerClose asChild><Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button></DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
