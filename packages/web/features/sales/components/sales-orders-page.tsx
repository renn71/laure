"use client";

import { Can } from "@/components/can";
import { PageHeader } from "@/components/ds";
import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  LayoutGrid, List, Plus, Search, ShoppingCart, SlidersHorizontal, X,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

type ViewMode = "table" | "grid";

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
          <Button size="sm" asChild className="mt-1 w-full">
            <Link href={`/ventas/despachos?orderId=${order.id}`}>Despachar</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

/** Solo se puede cancelar un pedido que aún no tiene despachos. */
function canCancel(order: SalesOrder) {
  return (order.status === "DRAFT" || order.status === "CONFIRMED") && (order.executions?.length ?? 0) === 0;
}

function CancelOrderButton({ order, farmId }: { order: SalesOrder; farmId: string }) {
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: () => cancelSalesOrder(farmId, order.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-orders", farmId] });
      toast.success("Pedido cancelado");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Button
      size="sm"
      variant="ghost"
      className="text-destructive"
      disabled={mut.isPending}
      onClick={() => {
        if (window.confirm("¿Cancelar este pedido? Esta acción no se puede deshacer.")) mut.mutate();
      }}
    >
      Cancelar
    </Button>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function SalesOrdersPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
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

  const filtered = useMemo(() => {
    let rows = orders;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((o) =>
        o.customer.name.toLowerCase().includes(q)
        || (o.environment.name ?? o.environment.code).toLowerCase().includes(q));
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
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="outline" onClick={() => setDetailOrder(row.original)}>Ver</Button>
          {canDispatch(row.original.status) && (
            <Button size="sm" asChild>
              <Link href={`/ventas/despachos?orderId=${row.original.id}`}>Despachar</Link>
            </Button>
          )}
          {canCancel(row.original) && <CancelOrderButton order={row.original} farmId={farmId} />}
        </div>
      ),
    },
  ], [farmId]);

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
  function clearAll() { setSearch(""); setFilterStatuses([]); setFilterTriggers([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  const sortedRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Pedidos de venta"
        description="Negociación comercial antes del despacho"
        actions={<Can permission={"sales.create"}><Button onClick={() => setWizardOpen(true)}>
          <Plus className="size-3.5" /> Nuevo pedido
        </Button></Can>}
      />

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Buscar por cliente, ambiente…"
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
        <div className="flex-1" />
        <div className="flex items-center rounded-md border p-0.5 gap-0.5">
          <Button type="button" variant={viewMode === "table" ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => setViewMode("table")} title="Vista tabla">
            <List className="size-4" />
          </Button>
          <Button type="button" variant={viewMode === "grid" ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => setViewMode("grid")} title="Vista grilla">
            <LayoutGrid className="size-4" />
          </Button>
        </div>
      </div>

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
          action={<Button onClick={() => setWizardOpen(true)}><Plus className="size-3.5" /> Nuevo pedido</Button>}
        />
      ) : viewMode === "table" ? (
        <div className="overflow-x-auto rounded-lg border">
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
      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Estado</Label>
              <div className="space-y-1">
                {ORDER_STATUSES.map((status) => (
                  <div key={status} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`os-${status}`} checked={filterStatuses.includes(status)} onCheckedChange={() => { setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`os-${status}`} className="cursor-pointer"><Badge variant={STATUS_VARIANT[status]}>{ORDER_STATUS_LABELS[status]}</Badge></Label>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <Label className="text-sm font-medium">Forma de pago</Label>
              <div className="space-y-1">
                {PAYMENT_TRIGGERS.map((trigger) => (
                  <div key={trigger} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterTriggers((p) => p.includes(trigger) ? p.filter((t) => t !== trigger) : [...p, trigger]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`pt-${trigger}`} checked={filterTriggers.includes(trigger)} onCheckedChange={() => { setFilterTriggers((p) => p.includes(trigger) ? p.filter((t) => t !== trigger) : [...p, trigger]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`pt-${trigger}`} className="cursor-pointer">{PAYMENT_TRIGGER_LABELS[trigger]}</Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => { setFilterStatuses([]); setFilterTriggers([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="w-full">Limpiar filtros</Button>
            <DrawerClose asChild><Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button></DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <NewOrderWizard open={wizardOpen} onOpenChange={setWizardOpen} farmId={farmId} />
      {detailOrder && <OrderDetailDialog order={detailOrder} farmId={farmId} onClose={() => setDetailOrder(null)} />}
    </div>
  );
}
