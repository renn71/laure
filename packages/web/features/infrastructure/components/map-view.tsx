"use client";

import { fold } from "@/lib/search";
import { LoginRedirect } from "@/components/login-redirect";
import { ClearFiltersButton, FilterButton, FilterDrawer, FilterGroup, PageHeader, SearchField, Toolbar } from "@/components/ds";
import { useMemo, useState, useEffect } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type SortingState,
  type PaginationState,
  type ColumnDef,
} from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import { Grid3X3, Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls } from "@/components/ui/data-table-helpers";

import { getBarn, listBarns } from "@/features/infrastructure/lib/api";
import { useInfraData } from "@/features/infrastructure/hooks/use-infra-data";
import { PenMap } from "@/features/infrastructure/components/pen-map";
import { PEN_STATUS_LABELS } from "@/features/infrastructure/types";
import type { PenRow, PenStatus } from "@/features/infrastructure/types";

const PEN_STATUSES: PenStatus[] = ["empty", "occupied", "maintenance"];

const PEN_STATUS_VARIANT: Record<PenStatus, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  empty: "outline",
  occupied: "success",
  maintenance: "secondary",
};

export function MapView() {
  const { farmId, loadingMe, me, router } = useInfraData();
  const searchParams = useSearchParams();

  const [selectedBarnId, setSelectedBarnId] = useState<string | null>(searchParams.get("barnId"));
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [search, setSearch] = useState("");
  const [filterStatuses, setFilterStatuses] = useState<PenStatus[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const id = searchParams.get("barnId");
    if (id) setSelectedBarnId(id);
  }, [searchParams]);

  const { data: barns = [] } = useQuery({
    enabled: !!farmId,
    queryKey: ["barns", farmId],
    queryFn: () => listBarns(farmId!),
  });

  const { data: selectedBarn } = useQuery({
    enabled: !!farmId && !!selectedBarnId,
    queryKey: ["barn", farmId, selectedBarnId],
    queryFn: () => getBarn(farmId!, selectedBarnId!),
  });

  const pens: PenRow[] = selectedBarn?.pens ?? [];

  const filteredPens = useMemo(() => {
    let rows = pens;
    if (search.trim()) {
      const q = fold(search.trim());
      rows = rows.filter(
        (p) => fold(p.code).includes(q) || fold(p.notes ?? "").includes(q)
      );
    }
    if (filterStatuses.length > 0) rows = rows.filter((p) => filterStatuses.includes(p.status));
    return rows;
  }, [pens, search, filterStatuses]);

  const penColumns = useMemo<ColumnDef<PenRow>[]>(() => [
    {
      accessorKey: "code",
      header: ({ column }) => <SortableHeader column={column} title="Código" />,
      cell: ({ row }) => <span className="font-mono text-sm font-medium">{row.original.code}</span>,
    },
    {
      id: "position",
      accessorFn: (r) => r.row * 100 + r.col,
      header: ({ column }) => <SortableHeader column={column} title="Posición" />,
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">F{row.original.row} C{row.original.col}</span>
      ),
    },
    {
      accessorKey: "status",
      header: ({ column }) => <SortableHeader column={column} title="Estado" />,
      cell: ({ row }) => (
        <Badge variant={PEN_STATUS_VARIANT[row.original.status]}>
          {PEN_STATUS_LABELS[row.original.status]}
        </Badge>
      ),
    },
    {
      accessorKey: "notes",
      header: "Notas",
      enableSorting: false,
      cell: ({ row }) =>
        row.original.notes ? (
          <span className="max-w-[200px] truncate text-muted-foreground text-sm block">{row.original.notes}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ], []);

  const penTable = useReactTable({
    data: filteredPens,
    columns: penColumns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const activeFilterCount = filterStatuses.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0;
  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  function clearAll() { setSearch(""); setFilterStatuses([]); resetPage(); }

  if (loadingMe) return <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-5 animate-spin" /> Cargando…</div>;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="text-muted-foreground text-sm">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Jaulas"
        description="Visualiza y edita el estado de cada jaula."
      />

      {/* Barn selector */}
      <div className="flex flex-wrap items-center gap-3">
        <Label className="shrink-0">Galpón</Label>
        <Select value={selectedBarnId ?? ""} onValueChange={(v) => { setSelectedBarnId(v); setPagination({ pageIndex: 0, pageSize: 20 }); setSearch(""); setFilterStatuses([]); }}>
          <SelectTrigger className="w-72">
            <SelectValue placeholder="Seleccionar galpón…" />
          </SelectTrigger>
          <SelectContent>
            {barns.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name} — {b.environment.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedBarn && (
          <span className="text-sm text-muted-foreground">
            {selectedBarn.rows} × {selectedBarn.cols} · {pens.length} jaulas
          </span>
        )}
      </div>

      {!selectedBarnId && (
        <p className="text-muted-foreground text-sm">Selecciona un galpón para ver el mapa de jaulas.</p>
      )}

      {selectedBarnId && !selectedBarn && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Cargando mapa…
        </div>
      )}

      {selectedBarn && (
        <>
          {/* Visual map */}
          <PenMap barn={selectedBarn} farmId={farmId} />

          <Separator />

          {/* Pen table header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">Jaulas</p>

            {/* Toolbar */}
            <Toolbar>
              <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar jaula…" />
              <FilterButton count={activeFilterCount} onClick={() => setDrawerOpen(true)} />
              {hasFilters && <ClearFiltersButton onClick={clearAll} />}
            </Toolbar>
          </div>

          {/* Pen table */}
          {penTable.getRowModel().rows.length === 0 ? (
            <EmptyState
              icon={Grid3X3}
              title={pens.length === 0 ? "Sin jaulas" : "Sin resultados"}
              description={pens.length === 0 ? "Este galpón no tiene jaulas configuradas." : "Prueba ajustando los filtros o la búsqueda."}
              hasFilters={hasFilters}
              onClear={clearAll}
            />
          ) : (
            <Table>
              <TableHeader>
                {penTable.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id}>
                    {hg.headers.map((h) => (
                      <TableHead key={h.id}>{h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}</TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {penTable.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {filteredPens.length > 0 && (
            <PaginationControls
              pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
              pageCount={penTable.getPageCount()} filteredCount={filteredPens.length}
              onPageChange={(p) => setPagination((prev) => ({ ...prev, pageIndex: p }))}
              onPageSizeChange={(s) => setPagination({ pageIndex: 0, pageSize: s })}
            />
          )}
        </>
      )}

      {/* Filtros */}
      <FilterDrawer open={drawerOpen} onOpenChange={setDrawerOpen} onClear={() => { setFilterStatuses([]); resetPage(); }}>
        <FilterGroup title="Estado de jaula" options={PEN_STATUSES} selected={filterStatuses} onChange={(v) => { setFilterStatuses(v); resetPage(); }} renderLabel={(status) => <Badge variant={PEN_STATUS_VARIANT[status]}>{PEN_STATUS_LABELS[status]}</Badge>} />
      </FilterDrawer>
    </div>
  );
}
