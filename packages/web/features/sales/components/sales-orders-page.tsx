"use client";

import { fold } from "@/lib/search";
import { Can } from "@/components/can";
import {
  ClearFiltersButton, FilterButton, FilterDrawer, FilterGroup, PageHeader, RowActions, SearchField, Toolbar, type ViewMode, ViewToggle,
} from "@/components/ds";
import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Ban, Eye, Plus, ShoppingCart, Truck } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { useAuth } from "@/hooks/use-auth";
import { cancelSalesOrder, listSalesOrders } from "../lib/api";
import { OrderDetailDialog } from "./order-detail-dialog";
import {
  ORDER_STATUS_LABELS, PAYMENT_TRIGGER_LABELS,
  type PaymentTrigger, type SalesOrder, type SalesOrderStatus,
} from "../types";
import { NewOrderWizard } from "./new-order-wizard";

const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABELS) as SalesOrderStatus[];
const PAYMENT_TRIGGERS = Object.keys(PAYMENT_TRIGGER_LABELS) as PaymentTrigger[];

const STATUS_VARIANT: Record<SalesOrderStatus, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  DRAFT: "outline",
  CONFIRMED: "default",
  PARTIALLY_DISPATCHED: "secondary",
  DISPATCHED: "success",
  SETTLED: "success",
  CANCELLED: "destructive",
};

function canDispatch(status: SalesOrderStatus) {
  return status === "CONFIRMED" || status === "PARTIALLY_DISPATCHED";
}

// ── Grid components ───────────────────────────────────────────────────────────

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i} className="flex flex-col">
          <CardHeader className="px-3 pt-3 pb-1.5 space-y-1.5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-16" />
          </CardHeader>
          <CardContent className="px-3 pb-3 flex flex-col gap-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-24" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function OrderCard({ order }: { order: SalesOrder }) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="px-3 pt-3 pb-1.5">
        <div className="min-w-0">
          <CardTitle className="text-sm font-semibold truncate leading-tight">{order.customer.name}</CardTitle>
          <div className="mt-1 flex flex-wrap gap-1">
            <Badge variant={STATUS_VARIANT[order.status]} className="text-[10px] px-1.5 py-0">{ORDER_STATUS_LABELS[order.status]}</Badge>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">{PAYMENT_TRIGGER_LABELS[order.paymentTrigger]}</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 flex flex-col gap-1.5 text-xs">
        <div className="flex justify-between text-muted-foreground">
          <span>Ambiente</span>
          <span className="truncate max-w-[120px] text-right">{order.environment.name ?? order.environment.code}</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>Cabezas</span>
          <span>{order.plannedHeadCount}</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>Bs/kg</span>
          <span>{order.pricePerKgBob?.toFixed(2) ?? "—"}</span>
        </div>
        {canDispatch(order.status) && (
          <Can permission="sales.dispatch.create">
            <Button size="sm" asChild className="mt-1 w-full">
              <Link href={`/ventas/despachos?orderId=${order.id}`}>Despachar</Link>
            </Button>
          </Can>
        )}
      </CardContent>
    </Card>
  );
}

/** Solo se puede cancelar un pedido que aún no tiene despachos. */
function canCancel(order: SalesOrder) {
  return (order.status === "DRAFT" || order.status === "CONFIRMED") && (order.executions?.length ?? 0) === 0;
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function SalesOrdersPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<SalesOrder | null>(null);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterStatuses, setFilterStatuses] = useState<SalesOrderStatus[]>([]);
  const [filterTriggers, setFilterTriggers] = useState<PaymentTrigger[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["sales-orders", farmId],
    queryFn: () => listSalesOrders(farmId),
    enabled: !!farmId,
  });

  const { mutate: cancel } = useMutation({
    mutationFn: (id: string) => cancelSalesOrder(farmId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-orders", farmId] });
      toast.success("Pedido cancelado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    let rows = orders;
    if (search.trim()) {
      const q = fold(search.trim());
      rows = rows.filter((o) =>
        fold(o.customer.name).includes(q)
        || fold(o.environment.name ?? o.environment.code).includes(q));
    }
    if (filterStatuses.length > 0) rows = rows.filter((o) => filterStatuses.includes(o.status));
    if (filterTriggers.length > 0) rows = rows.filter((o) => filterTriggers.includes(o.paymentTrigger));
    return rows;
  }, [orders, search, filterStatuses, filterTriggers]);

  const columns = useMemo<ColumnDef<SalesOrder>[]>(() => [
    {
      id: "customer", accessorFn: (o) => o.customer.name,
      header: ({ column }) => <SortableHeader column={column} title="Cliente" />,
      cell: ({ row }) => <span className="font-medium">{row.original.customer.name}</span>,
    },
    {
      id: "environment", accessorFn: (o) => o.environment.name ?? o.environment.code,
      header: ({ column }) => <SortableHeader column={column} title="Ambiente" />,
      cell: ({ row }) => row.original.environment.name ?? row.original.environment.code,
    },
    {
      accessorKey: "plannedHeadCount",
      header: ({ column }) => <SortableHeader column={column} title="Cabezas" />,
      cell: ({ row }) => <span className="text-right block">{row.original.plannedHeadCount}</span>,
    },
    {
      accessorKey: "pricePerKgBob",
      header: ({ column }) => <SortableHeader column={column} title="Bs/kg" />,
      cell: ({ row }) => <span className="text-right block">{row.original.pricePerKgBob?.toFixed(2) ?? "—"}</span>,
    },
    {
      accessorKey: "status",
      header: ({ column }) => <SortableHeader column={column} title="Estado" />,
      cell: ({ row }) => <Badge variant={STATUS_VARIANT[row.original.status]}>{ORDER_STATUS_LABELS[row.original.status]}</Badge>,
    },
    {
      accessorKey: "paymentTrigger",
      header: ({ column }) => <SortableHeader column={column} title="Pago" />,
      cell: ({ row }) => <span className="text-xs">{PAYMENT_TRIGGER_LABELS[row.original.paymentTrigger]}</span>,
    },
    {
      id: "actions", header: "", enableSorting: false,
      cell: ({ row }) => (
        <RowActions
          actions={[
            { label: "Ver pedido", icon: <Eye />, primary: true, onSelect: () => setDetailOrder(row.original) },
            { label: "Despachar", icon: <Truck />, primary: true, permission: "sales.dispatch.create", hidden: !canDispatch(row.original.status), href: `/ventas/despachos?orderId=${row.original.id}` },
            {
              label: "Cancelar pedido", icon: <Ban />, destructive: true, permission: "sales.orders.delete", hidden: !canCancel(row.original),
              onSelect: () => cancel(row.original.id),
              confirm: { title: "¿Cancelar este pedido?", description: "Esta acción no se puede deshacer." },
            },
          ]}
        />
      ),
    },
  ], [cancel]);

  const table = useReactTable({
    data: filtered, columns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const activeFilterCount = filterStatuses.length + filterTriggers.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0;
  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  function clearAll() { setSearch(""); setFilterStatuses([]); setFilterTriggers([]); resetPage(); }

  const sortedRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Pedidos de venta"
        description="Negociación comercial antes del despacho"
        actions={<Can permission="sales.orders.create"><Button onClick={() => setWizardOpen(true)}>
          <Plus className="size-3.5" /> Nuevo pedido
        </Button></Can>}
      />

      {/* Toolbar */}
      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar por cliente, ambiente…" />
        <FilterButton count={activeFilterCount} onClick={() => setDrawerOpen(true)} />
        {hasFilters && <ClearFiltersButton onClick={clearAll} />}
        <div className="flex-1" />
        <ViewToggle value={viewMode} onChange={setViewMode} />
      </Toolbar>

      {/* Content */}
      {isLoading ? (
        viewMode === "table" ? <TableSkeleton cols={columns.length} /> : <GridSkeleton />
      ) : sortedRows.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Sin pedidos"
          description="Crea el primer pedido de venta para negociar con un cliente antes del despacho."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={<Can permission="sales.orders.create"><Button onClick={() => setWizardOpen(true)}><Plus className="size-3.5" /> Nuevo pedido</Button></Can>}
        />
      ) : viewMode === "table" ? (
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
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {sortedRows.map((row) => <OrderCard key={row.original.id} order={row.original} />)}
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
      <FilterDrawer open={drawerOpen} onOpenChange={setDrawerOpen} onClear={() => { setFilterStatuses([]); setFilterTriggers([]); resetPage(); }}>
        <FilterGroup title="Estado" options={ORDER_STATUSES} selected={filterStatuses} onChange={(v) => { setFilterStatuses(v); resetPage(); }} renderLabel={(status) => <Badge variant={STATUS_VARIANT[status]}>{ORDER_STATUS_LABELS[status]}</Badge>} />
        <FilterGroup title="Forma de pago" options={PAYMENT_TRIGGERS} selected={filterTriggers} onChange={(v) => { setFilterTriggers(v); resetPage(); }} renderLabel={(trigger) => PAYMENT_TRIGGER_LABELS[trigger]} />
      </FilterDrawer>

      <NewOrderWizard open={wizardOpen} onOpenChange={setWizardOpen} farmId={farmId} />
      {detailOrder && <OrderDetailDialog order={detailOrder} farmId={farmId} onClose={() => setDetailOrder(null)} />}
    </div>
  );
}
