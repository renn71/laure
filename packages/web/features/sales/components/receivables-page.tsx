"use client";

import { Can } from "@/components/can";
import { PageHeader } from "@/components/ds";
import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, SlidersHorizontal, Wallet, X } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { useAuth } from "@/hooks/use-auth";
import { listReceivables, recordPayment } from "../lib/api";
import { INSTALLMENT_STATUS_LABELS, type PaymentInstallmentStatus, type PaymentMethod, type ReceivableRow } from "../types";

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "CASH", label: "Efectivo" },
  { value: "TRANSFER", label: "Transferencia" },
  { value: "CHECK", label: "Cheque" },
  { value: "DEPOSIT", label: "Depósito" },
  { value: "OTHER", label: "Otro" },
];

const INSTALLMENT_STATUSES = Object.keys(INSTALLMENT_STATUS_LABELS) as PaymentInstallmentStatus[];

const STATUS_VARIANT: Record<PaymentInstallmentStatus, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  PENDING: "outline",
  PARTIAL: "secondary",
  PAID: "success",
  OVERDUE: "destructive",
};

export function ReceivablesPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [payTarget, setPayTarget] = useState<{ executionId: string; installmentId: string; amount: number; pending: number } | null>(null);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterStatuses, setFilterStatuses] = useState<PaymentInstallmentStatus[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: rows = [], isLoading } = useQuery<ReceivableRow[]>({
    queryKey: ["sales-receivables", farmId],
    queryFn: () => listReceivables(farmId),
    enabled: !!farmId,
  });

  const filtered = useMemo(() => {
    let result = rows;
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((r) => r.saleExecution.customer.name.toLowerCase().includes(q));
    }
    if (filterStatuses.length > 0) result = result.filter((r) => filterStatuses.includes(r.status));
    return result;
  }, [rows, search, filterStatuses]);

  const columns = useMemo<ColumnDef<ReceivableRow>[]>(() => [
    {
      id: "customer", accessorFn: (r) => r.saleExecution.customer.name,
      header: ({ column }) => <SortableHeader column={column} title="Cliente" />,
      cell: ({ row }) => <span className="font-medium">{row.original.saleExecution.customer.name}</span>,
    },
    {
      accessorKey: "installmentNumber",
      header: ({ column }) => <SortableHeader column={column} title="Cuota" />,
      cell: ({ row }) => `#${row.original.installmentNumber}`,
    },
    {
      accessorKey: "dueDate",
      header: ({ column }) => <SortableHeader column={column} title="Vence" />,
      cell: ({ row }) => new Date(row.original.dueDate).toLocaleDateString("es-BO"),
    },
    {
      accessorKey: "amountBob",
      header: ({ column }) => <SortableHeader column={column} title="Monto" />,
      cell: ({ row }) => <span className="text-right block">{row.original.amountBob.toFixed(2)} Bs</span>,
    },
    {
      accessorKey: "paidAmountBob",
      header: ({ column }) => <SortableHeader column={column} title="Pagado" />,
      cell: ({ row }) => <span className="text-right block">{row.original.paidAmountBob.toFixed(2)} Bs</span>,
    },
    {
      accessorKey: "status",
      header: ({ column }) => <SortableHeader column={column} title="Estado" />,
      cell: ({ row }) => <Badge variant={STATUS_VARIANT[row.original.status]}>{INSTALLMENT_STATUS_LABELS[row.original.status]}</Badge>,
    },
    {
      id: "actions", header: "", enableSorting: false,
      cell: ({ row }) => {
        const r = row.original;
        const pending = r.amountBob - r.paidAmountBob;
        if (r.status === "PAID") return null;
        return (
          <div className="flex justify-end">
            <Can permission="sales.settle"><Button size="sm" onClick={() => setPayTarget({ executionId: r.saleExecution.id, installmentId: r.id, amount: r.amountBob, pending })}>
              Registrar pago
            </Button></Can>
          </div>
        );
      },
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

  const activeFilterCount = filterStatuses.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0;
  function clearAll() { setSearch(""); setFilterStatuses([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  const sortedRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Cobros"
        description="Cuotas pendientes y registro de pagos"
      />

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Buscar por cliente…"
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
          icon={Wallet}
          title="Sin cuotas pendientes"
          description="Las cuotas se generan automáticamente al confirmar una liquidación con pago en cuotas."
          hasFilters={hasFilters}
          onClear={clearAll}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table className="min-w-[700px]">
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
              <Label className="text-sm font-medium">Estado</Label>
              <div className="space-y-1">
                {INSTALLMENT_STATUSES.map((status) => (
                  <div key={status} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`is-${status}`} checked={filterStatuses.includes(status)} onCheckedChange={() => { setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`is-${status}`} className="cursor-pointer"><Badge variant={STATUS_VARIANT[status]}>{INSTALLMENT_STATUS_LABELS[status]}</Badge></Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => { setFilterStatuses([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="w-full">Limpiar filtros</Button>
            <DrawerClose asChild><Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button></DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {payTarget && (
        <PaymentDialog
          farmId={farmId}
          target={payTarget}
          open
          onClose={() => setPayTarget(null)}
        />
      )}
    </div>
  );
}

function PaymentDialog({
  farmId, target, open, onClose,
}: {
  farmId: string;
  target: { executionId: string; installmentId: string; pending: number };
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState(String(target.pending.toFixed(2)));
  const [method, setMethod] = useState<PaymentMethod>("TRANSFER");
  const [reference, setReference] = useState("");

  const mut = useMutation({
    mutationFn: () => recordPayment(farmId, target.executionId, {
      amountBob: parseFloat(amount),
      paymentMethod: method,
      installmentId: target.installmentId,
      paymentReference: reference || undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-receivables", farmId] });
      toast.success("Pago registrado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>Registrar pago</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Monto Bs *</Label><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div>
            <Label>Forma de pago</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>Referencia</Label><Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Nº transferencia, cheque…" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={mut.isPending || !amount} onClick={() => mut.mutate()}>{mut.isPending ? "Guardando…" : "Registrar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
