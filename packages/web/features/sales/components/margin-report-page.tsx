"use client";

import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Search, SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { useAuth } from "@/hooks/use-auth";
import { getBatchMarginReport } from "../lib/api";
import type { BatchMarginRow } from "../types";

export function MarginReportPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: rows = [], isLoading } = useQuery<BatchMarginRow[]>({
    queryKey: ["batch-margin", farmId, from?.toISOString() ?? null, to?.toISOString() ?? null],
    queryFn: () => getBatchMarginReport(farmId, from?.toISOString(), to?.toISOString()),
    enabled: !!farmId,
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) =>
      r.batch.code.toLowerCase().includes(q)
      || r.saleExecutionLine.saleExecution.customer.name.toLowerCase().includes(q));
  }, [rows, search]);

  const totalMargin = filtered.reduce((s, r) => s + r.marginBob, 0);

  const columns = useMemo<ColumnDef<BatchMarginRow>[]>(() => [
    {
      id: "batch", accessorFn: (r) => r.batch.code,
      header: ({ column }) => <SortableHeader column={column} title="Lote" />,
      cell: ({ row }) => <span className="font-medium">{row.original.batch.code}</span>,
    },
    {
      id: "customer", accessorFn: (r) => r.saleExecutionLine.saleExecution.customer.name,
      header: ({ column }) => <SortableHeader column={column} title="Cliente" />,
      cell: ({ row }) => row.original.saleExecutionLine.saleExecution.customer.name,
    },
    {
      accessorKey: "revenueBob",
      header: ({ column }) => <SortableHeader column={column} title="Ingreso" />,
      cell: ({ row }) => <span className="text-right block">{row.original.revenueBob.toFixed(2)}</span>,
    },
    {
      accessorKey: "foodCostBob",
      header: ({ column }) => <SortableHeader column={column} title="Alimento" />,
      cell: ({ row }) => <span className="text-right block">{row.original.foodCostBob.toFixed(2)}</span>,
    },
    {
      accessorKey: "medicineCostBob",
      header: ({ column }) => <SortableHeader column={column} title="Medicina" />,
      cell: ({ row }) => <span className="text-right block">{row.original.medicineCostBob.toFixed(2)}</span>,
    },
    {
      accessorKey: "marginBob",
      header: ({ column }) => <SortableHeader column={column} title="Margen" />,
      cell: ({ row }) => <span className="text-right block font-medium">{row.original.marginBob.toFixed(2)}</span>,
    },
    {
      accessorKey: "marginPerHeadBob",
      header: ({ column }) => <SortableHeader column={column} title="Margen/cab" />,
      cell: ({ row }) => <span className="text-right block">{row.original.marginPerHeadBob?.toFixed(2) ?? "—"}</span>,
    },
    {
      accessorKey: "computedAt",
      header: ({ column }) => <SortableHeader column={column} title="Fecha" />,
      cell: ({ row }) => new Date(row.original.computedAt).toLocaleDateString("es-BO"),
    },
  ], []);

  const table = useReactTable({
    data: filtered, columns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const activeFilterCount = (from ? 1 : 0) + (to ? 1 : 0);
  const hasFilters = !!search.trim() || activeFilterCount > 0;
  function clearAll() { setSearch(""); setFrom(null); setTo(null); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  const sortedRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Margen por lote</h1>
          <p className="text-sm text-muted-foreground">Costos vs ingreso real post-liquidación</p>
        </div>
        {!isLoading && filtered.length > 0 && (
          <p className="text-sm">Margen total: <strong>{totalMargin.toFixed(2)} Bs</strong></p>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Buscar por lote, cliente…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }}
            className="pl-8"
          />
          {search && (
            <button type="button" onClick={() => { setSearch(""); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(true)} className="shrink-0">
          <SlidersHorizontal className="mr-1.5 size-4" />Filtros
          {activeFilterCount > 0 && <span className="ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">{activeFilterCount}</span>}
        </Button>
        {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearAll} className="text-muted-foreground shrink-0"><X className="mr-1 size-3.5" /> Limpiar</Button>}
      </div>

      {/* Content */}
      {isLoading ? (
        <TableSkeleton cols={columns.length} />
      ) : sortedRows.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Sin ventas liquidadas"
          description="El margen por lote aparecerá aquí una vez que se confirmen liquidaciones."
          hasFilters={hasFilters}
          onClear={clearAll}
        />
      ) : (
        <div className="rounded-md border overflow-x-auto">
          <Table className="min-w-[800px]">
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>{hg.headers.map((h) => <TableHead key={h.id}>{h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}</TableHead>)}</TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {sortedRows.map((row) => (
                <TableRow key={row.id}>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {!isLoading && filtered.length > 0 && (
        <PaginationControls
          pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
          pageCount={table.getPageCount()} filteredCount={filtered.length}
          onPageChange={(p) => setPagination((prev) => ({ ...prev, pageIndex: p }))}
          onPageSizeChange={(s) => setPagination({ pageIndex: 0, pageSize: s })}
        />
      )}

      {/* Filter drawer */}
      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Rango de fechas</Label>
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Desde</Label>
                  <DatePicker value={from} onChange={(d) => { setFrom(d); setPagination((p) => ({ ...p, pageIndex: 0 })); }} placeholder="Sin límite" className="w-full" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Hasta</Label>
                  <DatePicker value={to} onChange={(d) => { setTo(d); setPagination((p) => ({ ...p, pageIndex: 0 })); }} placeholder="Sin límite" className="w-full" />
                </div>
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => { setFrom(null); setTo(null); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="w-full">Limpiar filtros</Button>
            <DrawerClose asChild><Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button></DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
