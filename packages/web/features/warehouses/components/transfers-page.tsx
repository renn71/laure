"use client";

import { matchesSearch } from "@/lib/search";
import { fmtQty } from "@/lib/format";
import { LoginRedirect } from "@/components/login-redirect";
import { FilterBar, FilterSelect, PageHeader, SearchField, Toolbar } from "@/components/ds";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, ArrowRight, Check, Truck, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/data-table-helpers";
import { cn } from "@/lib/utils";
import { canMe } from "@/features/access/lib/can";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { cancelTransfer, listTransfers, receiveTransfer } from "../lib/api";
import { useInventoryContext, useWarehouses } from "../hooks/use-warehouses";
import { TRANSFER_STATUS_LABELS, type InventoryTransfer, type TransferStatus } from "../types";
import { TransferDialog } from "./transfer-dialog";

const STATUS_STYLE: Record<TransferStatus, string> = {
  IN_TRANSIT: "bg-warning-soft text-warning-soft-foreground",
  RECEIVED: "bg-success-soft text-success-soft-foreground",
  CANCELLED: "bg-muted text-muted-foreground",
};

const STATUS_OPTIONS: { value: TransferStatus; label: string }[] = [
  { value: "IN_TRANSIT", label: "En tránsito" },
  { value: "RECEIVED", label: "Recibidas" },
  { value: "CANCELLED", label: "Anuladas" },
];
// La pantalla abre con lo que falta recibir.
const DEFAULT_STATUS: TransferStatus = "IN_TRANSIT";

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}
const person = (p: { firstName: string; lastName: string } | null) => (p ? `${p.firstName} ${p.lastName}` : "—");

export function TransfersPage() {
  const qc = useQueryClient();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const canCreate = canMe(me, "warehouse.transfers.create");
  const canReceive = canMe(me, "warehouse.transfers.edit");
  const { active } = useWarehouses(farmId);
  const { context } = useInventoryContext(farmId);

  const [status, setStatus] = useState<TransferStatus | "">(DEFAULT_STATUS);
  const [search, setSearch] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: "receive" | "cancel"; transfer: InventoryTransfer } | null>(null);

  const { data: transfers = [], isLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["transfers", farmId, status],
    queryFn: () => listTransfers(farmId!, status ? { status } : {}),
  });
  const { data: inTransit = [] } = useQuery({
    enabled: !!farmId,
    queryKey: ["transfers", farmId, "IN_TRANSIT"],
    queryFn: () => listTransfers(farmId!, { status: "IN_TRANSIT" }),
  });

  const filtered = transfers.filter((t) =>
    matchesSearch(search, `T-${t.number}`, t.fromWarehouse.name, t.toWarehouse.name, t.notes, ...t.lines.map((l) => l.item.name)),
  );

  const hasFilters = !!search.trim() || status !== DEFAULT_STATUS;
  const clearAll = () => { setSearch(""); setStatus(DEFAULT_STATUS); };

  const act = useMutation({
    mutationFn: ({ kind, transfer }: { kind: "receive" | "cancel"; transfer: InventoryTransfer }) =>
      kind === "receive" ? receiveTransfer(farmId!, transfer.id) : cancelTransfer(farmId!, transfer.id),
    onSuccess: async (t, v) => {
      await Promise.all(["transfers", "inventory", "warehouses", "warehouse", "kardex", "food-bags"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success(v.kind === "receive" ? `T-${t.number} recibida en ${t.toWarehouse.name}` : `T-${t.number} anulada; el stock volvió a ${t.fromWarehouse.name}`);
      setConfirm(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  const withReceipt = context?.settings.transferMode === "WITH_RECEIPT";
  const canAct = (t: InventoryTransfer, side: "to" | "from") => {
    if (!canReceive || t.status !== "IN_TRANSIT") return false;
    if (!context?.restricted) return true;
    const id = side === "to" ? t.toWarehouse.id : t.fromWarehouse.id;
    return context.warehouses.some((w) => w.id === id);
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Transferencias"
        description={<>{withReceipt ? "Envíos entre almacenes; el destino confirma la recepción" : "Traslados de stock entre almacenes"}</>}
        actions={<>{canCreate && active.length > 1 && (
          <Button type="button" onClick={() => setNewOpen(true)}><ArrowLeftRight className="size-3.5" />Nueva<span className="hidden sm:inline"> transferencia</span></Button>
        )}</>}
      />

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por insumo, almacén o número…" />
        <FilterBar count={status !== DEFAULT_STATUS ? 1 : 0} canClear={hasFilters} onClear={clearAll}>
          <FilterSelect
            label="Estado"
            allLabel="Todas"
            defaultValue={DEFAULT_STATUS}
            value={status}
            onChange={setStatus}
            options={STATUS_OPTIONS.map((o) => (o.value === "IN_TRANSIT" ? { ...o, count: inTransit.length } : o))}
          />
        </FilterBar>
      </Toolbar>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Truck}
          title={status === "IN_TRANSIT" ? "Nada en tránsito" : "Sin transferencias"}
          description={status === "IN_TRANSIT" ? "Las transferencias pendientes de recibir aparecerán aquí." : "Aún no se registraron traslados entre almacenes."}
          hasFilters={hasFilters}
          onClear={clearAll}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {filtered.map((t) => (
            <li key={t.id} className="flex flex-col gap-3 rounded-lg border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums">T-{t.number}</span>
                    <span className={cn("inline-flex items-center rounded-[6px] px-2 py-0.5 text-[11px] font-medium leading-4", STATUS_STYLE[t.status])}>
                      {TRANSFER_STATUS_LABELS[t.status]}
                    </span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px]">
                    {t.fromWarehouse.name}<ArrowRight className="size-3 text-muted-foreground" />{t.toWarehouse.name}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {canAct(t, "from") && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setConfirm({ kind: "cancel", transfer: t })}>
                      <X className="size-3.5" />Anular
                    </Button>
                  )}
                  {canAct(t, "to") && (
                    <Button type="button" size="sm" onClick={() => setConfirm({ kind: "receive", transfer: t })}>
                      <Check className="size-3.5" />Recibir
                    </Button>
                  )}
                </div>
              </div>

              <ul className="space-y-1 border-t pt-3 text-[13px]">
                {t.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3">
                    <span className="truncate">{l.item.name}</span>
                    <span className="shrink-0 tabular-nums">{fmtQty(l.quantity)} <span className="text-muted-foreground">{l.item.unit}</span></span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                <span>Enviada {formatDateTime(t.sentAt)} · {person(t.createdBy)}</span>
                {t.receivedAt && <span>Recibida {formatDateTime(t.receivedAt)} · {person(t.receivedBy)}</span>}
                {t.cancelledAt && <span>Anulada {formatDateTime(t.cancelledAt)}</span>}
              </div>
              {t.notes && <p className="text-xs text-muted-foreground">{t.notes}</p>}
            </li>
          ))}
        </ul>
      )}

      {newOpen && <TransferDialog farmId={farmId} open onOpenChange={setNewOpen} />}

      {confirm && (
        <Dialog open onOpenChange={(v) => { if (!v) setConfirm(null); }}>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>{confirm.kind === "receive" ? `Recibir T-${confirm.transfer.number}` : `Anular T-${confirm.transfer.number}`}</DialogTitle>
              <DialogDescription>
                {confirm.kind === "receive"
                  ? `Confirma que llegó todo a ${confirm.transfer.toWarehouse.name}. El stock se sumará a ese almacén.`
                  : `El stock vuelve a ${confirm.transfer.fromWarehouse.name}. Esta acción no se puede deshacer.`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setConfirm(null)}>Volver</Button>
              <Button
                type="button"
                variant={confirm.kind === "cancel" ? "destructive" : "default"}
                disabled={act.isLoading}
                onClick={() => act.mutate(confirm)}
              >
                {confirm.kind === "receive" ? "Confirmar recepción" : "Anular transferencia"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
