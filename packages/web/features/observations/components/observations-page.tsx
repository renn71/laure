"use client";

import { fold } from "@/lib/search";
import { LoginRedirect } from "@/components/login-redirect";
import {
  ClearFiltersButton, DateRangeFilter, FilterButton, FilterDrawer, FilterGroup, inDateRange, PageHeader, RowActions, SearchField, Toolbar,
} from "@/components/ds";
import { canMe } from "@/features/access/lib/can";
import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { PhotoThumbs } from "@/components/photo-thumbs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { fetchMe } from "@/features/auth/lib/fetch-me";
import { OBSERVATION_TYPE_LABELS, OBSERVATION_TYPES } from "../types";
import type { ObservationRow, ObservationType } from "../types";
import { deleteObservation, listObservations } from "../lib/api";
import { CreateObservationDialog } from "./create-observation-dialog";

const TYPE_VARIANT: Record<ObservationType, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  GENERAL: "outline", DEATH: "destructive", DISEASE: "secondary", BEHAVIOR: "default", FEEDING: "success",
};

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

export function ObservationsPage() {
  const qc = useQueryClient();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const isAdmin = canMe(me, "observations.notes.delete");
  const canCreate = canMe(me, "observations.notes.create");

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<ObservationType[]>([]);
  const [range, setRange] = useState({ from: "", to: "" });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: observations = [], isLoading: obsLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["observations", farmId],
    queryFn: () => listObservations(farmId!),
  });

  const delObs = useMutation({
    mutationFn: (id: string) => deleteObservation(farmId!, id),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["observations", farmId] }); toast.success("Observación eliminada"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    let rows = observations;
    if (search.trim()) {
      const q = fold(search.trim());
      rows = rows.filter((o) => fold(o.animal?.earTag ?? "").includes(q) || fold(o.pen?.code ?? "").includes(q) || fold(o.notes ?? "").includes(q));
    }
    if (filterTypes.length > 0) rows = rows.filter((o) => filterTypes.includes(o.type));
    return rows.filter((o) => inDateRange(o.recordedAt, range.from, range.to));
  }, [observations, search, filterTypes, range]);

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
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="max-w-[220px] truncate text-muted-foreground text-sm block">{row.original.notes ?? "—"}</span>
            <PhotoThumbs farmId={farmId ?? ""} photos={row.original.photos} />
          </div>
        ),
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
          <RowActions
            actions={[
              {
                label: "Eliminar", icon: <Trash2 />, destructive: true, disabled: delObs.isPending, onSelect: () => delObs.mutate(row.original.id),
                confirm: { title: "¿Eliminar esta observación?", description: "No se puede deshacer." },
              },
            ]}
          />
        ),
      });
    }
    return base;
  }, [isAdmin, delObs, farmId]);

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
  const hasFilters = !!search.trim() || activeFilterCount > 0 || !!range.from || !!range.to;
  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  function clearAll() { setSearch(""); setFilterTypes([]); setRange({ from: "", to: "" }); resetPage(); }

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Observaciones"
        description={<>{observations.length} registros</>}
        actions={<>{canCreate && <CreateObservationDialog farmId={farmId} />}</>}
      />

      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar por animal, jaula, notas…" />
        <DateRangeFilter optional from={range.from} to={range.to} onChange={(from, to) => { setRange({ from, to }); resetPage(); }} />
        <FilterButton count={activeFilterCount} onClick={() => setDrawerOpen(true)} />
        {hasFilters && <ClearFiltersButton onClick={clearAll} />}
      </Toolbar>

      {obsLoading ? (
        <TableSkeleton cols={columns.length} />
      ) : table.getRowModel().rows.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Sin observaciones"
          description="Las observaciones registradas sobre animales y jaulas aparecerán aquí."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={canCreate && <CreateObservationDialog farmId={farmId} />}
        />
      ) : (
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
      )}

      {!obsLoading && filtered.length > 0 && (
        <PaginationControls
          pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
          pageCount={table.getPageCount()} filteredCount={filtered.length}
          onPageChange={(p) => setPagination((prev) => ({ ...prev, pageIndex: p }))}
          onPageSizeChange={(s) => setPagination({ pageIndex: 0, pageSize: s })}
        />
      )}

      <FilterDrawer open={drawerOpen} onOpenChange={setDrawerOpen} onClear={() => { setFilterTypes([]); resetPage(); }}>
        <FilterGroup title="Tipo de observación" options={OBSERVATION_TYPES} selected={filterTypes} onChange={(v) => { setFilterTypes(v); resetPage(); }} renderLabel={(type) => <Badge variant={TYPE_VARIANT[type]}>{OBSERVATION_TYPE_LABELS[type]}</Badge>} />
      </FilterDrawer>
    </div>
  );
}
