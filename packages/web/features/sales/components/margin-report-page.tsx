"use client";

import { ClearFiltersButton, DateRangeFilter, SearchField, Toolbar } from "@/components/ds";
import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";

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
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const fromIso = from ? new Date(`${from}T00:00:00`).toISOString() : undefined;
  const toIso = to ? new Date(`${to}T23:59:59`).toISOString() : undefined;

  const { data: rows = [], isLoading } = useQuery<BatchMarginRow[]>({
    queryKey: ["batch-margin", farmId, from, to],
    queryFn: () => getBatchMarginReport(farmId, fromIso, toIso),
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

  const hasFilters = !!search.trim() || !!from || !!to;
  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  function clearAll() { setSearch(""); setFrom(""); setTo(""); resetPage(); }

  const sortedRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Margen por lote</h2>
          <p className="text-sm text-muted-foreground">Costos contra el ingreso real después de la liquidación</p>
        </div>
        {!isLoading && filtered.length > 0 && <p className="text-sm">Margen total: <strong>{totalMargin.toFixed(2)} Bs</strong></p>}
      </div>

      {/* Toolbar */}
      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar por lote, cliente…" />
        <DateRangeFilter optional from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); resetPage(); }} />
        {hasFilters && <ClearFiltersButton onClick={clearAll} />}
      </Toolbar>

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
    </div>
  );
}
