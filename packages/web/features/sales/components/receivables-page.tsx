"use client";

import { fold } from "@/lib/search";
import { ClearFiltersButton, FilterButton, FilterDrawer, FilterGroup, PageHeader, RowActions, SearchField, Toolbar } from "@/components/ds";
import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HandCoins, Wallet } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
      const q = fold(search.trim());
      result = result.filter((r) => fold(r.saleExecution.customer.name).includes(q));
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
        return (
          <RowActions
            actions={[
              {
                label: "Registrar pago", icon: <HandCoins />, primary: true, permission: "sales.receivables.create", hidden: r.status === "PAID",
                onSelect: () => setPayTarget({ executionId: r.saleExecution.id, installmentId: r.id, amount: r.amountBob, pending: r.amountBob - r.paidAmountBob }),
              },
            ]}
          />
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
  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  function clearAll() { setSearch(""); setFilterStatuses([]); resetPage(); }

  const sortedRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Cobros"
        description="Cuotas pendientes y registro de pagos"
      />

      {/* Toolbar */}
      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar por cliente…" />
        <FilterButton count={activeFilterCount} onClick={() => setDrawerOpen(true)} />
        {hasFilters && <ClearFiltersButton onClick={clearAll} />}
      </Toolbar>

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
      <FilterDrawer open={drawerOpen} onOpenChange={setDrawerOpen} onClear={() => { setFilterStatuses([]); resetPage(); }}>
        <FilterGroup title="Estado" options={INSTALLMENT_STATUSES} selected={filterStatuses} onChange={(v) => { setFilterStatuses(v); resetPage(); }} renderLabel={(status) => <Badge variant={STATUS_VARIANT[status]}>{INSTALLMENT_STATUS_LABELS[status]}</Badge>} />
      </FilterDrawer>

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
