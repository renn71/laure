"use client";

import { LoginRedirect } from "@/components/login-redirect";
import { PageHeader } from "@/components/ds";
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
import { Grid3X3, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle,
} from "@/components/ui/drawer";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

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
      const q = search.toLowerCase();
      rows = rows.filter(
        (p) => p.code.toLowerCase().includes(q) || (p.notes ?? "").toLowerCase().includes(q)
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
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Buscar jaula…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 w-48"
                />
                {search && (
                  <button type="button" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(true)} className="shrink-0">
                <SlidersHorizontal className="mr-1.5 size-4" />
                Filtros
                {activeFilterCount > 0 && (
                  <span className="ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
              {(search || activeFilterCount > 0) && (
                <Button type="button" variant="ghost" size="sm" onClick={() => { setSearch(""); setFilterStatuses([]); }} className="text-muted-foreground shrink-0">
                  <X className="mr-1 size-3.5" /> Limpiar
                </Button>
              )}
            </div>
          </div>

          {/* Pen table */}
          {penTable.getRowModel().rows.length === 0 ? (
            <EmptyState
              icon={Grid3X3}
              title={pens.length === 0 ? "Sin jaulas" : "Sin resultados"}
              description={pens.length === 0 ? "Este galpón no tiene jaulas configuradas." : "Prueba ajustando los filtros o la búsqueda."}
              hasFilters={!!search.trim() || filterStatuses.length > 0}
              onClear={() => { setSearch(""); setFilterStatuses([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}
            />
          ) : (
            <div className="overflow-hidden rounded-lg border">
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
            </div>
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

      {/* Filter Drawer */}
      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Estado de jaula</Label>
              <div className="space-y-1">
                {PEN_STATUSES.map((status) => (
                  <div key={status} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status])}>
                    <Checkbox id={`ps-${status}`} checked={filterStatuses.includes(status)}
                      onCheckedChange={() => setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status])} />
                    <Label htmlFor={`ps-${status}`} className="cursor-pointer">
                      <Badge variant={PEN_STATUS_VARIANT[status]}>{PEN_STATUS_LABELS[status]}</Badge>
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => setFilterStatuses([])} className="w-full">Limpiar filtros</Button>
            <DrawerClose asChild>
              <Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
