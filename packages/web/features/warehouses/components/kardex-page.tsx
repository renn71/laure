"use client";

import { fmtQty } from "@/lib/format";
import { LoginRedirect } from "@/components/login-redirect";
import { PageHeader } from "@/components/ds";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ArrowLeft, ArrowRight, Download, History, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, TableSkeleton } from "@/components/ui/data-table-helpers";
import { cn } from "@/lib/utils";
import { canMe } from "@/features/access/lib/can";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listInventory } from "@/features/inventory/lib/api";
import { MOVEMENT_TYPE_LABELS, type MovementType } from "@/features/inventory/types";
import { downloadKardexCsv, listKardex } from "../lib/api";
import { useWarehouses } from "../hooks/use-warehouses";
import { isTransfer, movementDirection, type KardexMovement } from "../types";
import { ALL_WAREHOUSES, WarehouseSelect } from "./warehouse-select";
import { TransferDialog } from "./transfer-dialog";

const ALL = "__all__";
const PAGE_SIZE = 50;
const FILTER_TYPES: MovementType[] = ["ENTRY", "EXIT", "TRANSFER_OUT", "TRANSFER_IN", "ADJUSTMENT", "ANIMAL_TREATMENT", "BATCH_TREATMENT", "DISCARD"];

export const DIRECTION_STYLE = {
  in: "bg-success-soft text-success-soft-foreground",
  out: "bg-danger-soft text-danger-soft-foreground",
  set: "bg-warning-soft text-warning-soft-foreground",
} as const;

const SHORT_LABEL: Partial<Record<MovementType, string>> = { TRANSFER_OUT: "Transf. salida", TRANSFER_IN: "Transf. entrada" };

function TypeTag({ m }: { m: KardexMovement }) {
  return (
    <span className={cn("inline-flex w-fit items-center rounded-[6px] px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap", DIRECTION_STYLE[movementDirection(m)])}>
      {SHORT_LABEL[m.type] ?? MOVEMENT_TYPE_LABELS[m.type]}
    </span>
  );
}

function SignedQty({ m }: { m: KardexMovement }) {
  const dir = movementDirection(m);
  const sign = dir === "in" ? "+" : dir === "out" ? "−" : "=";
  return (
    <span className="tabular-nums whitespace-nowrap">
      {sign}{fmtQty(m.quantity)} <span className="text-muted-foreground">{m.item.unit}</span>
    </span>
  );
}

function Place({ m }: { m: KardexMovement }) {
  if (!isTransfer(m.type) || !m.targetWarehouse) return <span>{m.warehouse?.name ?? "—"}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {m.warehouse?.name ?? "—"}
      <span className="text-xs text-muted-foreground">{m.type === "TRANSFER_OUT" ? `→ ${m.targetWarehouse.name}` : `← ${m.targetWarehouse.name}`}</span>
    </span>
  );
}

function reference(m: KardexMovement) {
  return [m.animal?.earTag, m.batch ? `Lote ${m.batch.code}` : null, m.diagnosis, m.notes].filter(Boolean).join(" · ");
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function KardexPage() {
  const params = useSearchParams();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const canManage = canMe(me, "warehouse.manage");
  const { warehouses, active } = useWarehouses(farmId);

  const [warehouseId, setWarehouseId] = useState(params.get("almacen") ?? ALL_WAREHOUSES);
  const [itemId, setItemId] = useState(params.get("insumo") ?? ALL);
  const [type, setType] = useState<string>(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [transferOpen, setTransferOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const whFilter = warehouseId === ALL_WAREHOUSES ? undefined : warehouseId;
  const itemFilter = itemId === ALL ? undefined : itemId;
  const filters = {
    warehouseId: whFilter,
    itemId: itemFilter,
    type: type === ALL ? undefined : (type as MovementType),
    from: from || undefined,
    to: to || undefined,
  };

  const { data, isLoading, isFetching } = useQuery({
    enabled: !!farmId,
    queryKey: ["kardex", farmId, filters, page],
    queryFn: () => listKardex(farmId!, { ...filters, page, pageSize: PAGE_SIZE }),
    keepPreviousData: true,
  });
  const movements = data?.items ?? [];
  const { data: items = [] } = useQuery({
    enabled: !!farmId,
    queryKey: ["inventory", farmId],
    queryFn: () => listInventory(farmId!),
  });

  const hasFilters = !!(whFilter || itemFilter || filters.type || from || to);
  function setFilter<T>(setter: (v: T) => void) {
    return (v: T) => { setter(v); setPage(1); };
  }
  function clearAll() { setWarehouseId(ALL_WAREHOUSES); setItemId(ALL); setType(ALL); setFrom(""); setTo(""); setPage(1); }

  async function exportCsv() {
    if (!farmId) return;
    setExporting(true);
    try {
      await downloadKardexCsv(farmId, filters);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setExporting(false);
    }
  }

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Movimientos"
        description="Kardex de entradas, salidas y transferencias por almacén"
        actions={<><Button type="button" variant="outline" onClick={exportCsv} disabled={exporting || !data?.total} className="px-2.5 sm:px-3.5" aria-label="Exportar CSV">
            {exporting ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            <span className="hidden sm:inline">Exportar</span>
          </Button>
          {canManage && active.length > 1 && (
            <Button type="button" onClick={() => setTransferOpen(true)}>
              <ArrowLeftRight className="size-3.5" />Transferir
            </Button>
          )}</>}
      />

      {/* Filtros */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-[repeat(3,minmax(0,1fr))_auto_auto_auto] md:items-center">
        <WarehouseSelect warehouses={warehouses} value={warehouseId} onChange={setFilter(setWarehouseId)} allowAll className="col-span-2 md:col-span-1" />
        <Select value={itemId} onValueChange={setFilter(setItemId)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos los insumos</SelectItem>
            {items.map((i) => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setFilter(setType)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos los tipos</SelectItem>
            {FILTER_TYPES.map((t) => <SelectItem key={t} value={t}>{MOVEMENT_TYPE_LABELS[t]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input type="date" value={from} onChange={(e) => setFilter(setFrom)(e.target.value)} aria-label="Desde" className="md:w-36" />
        <Input type="date" value={to} onChange={(e) => setFilter(setTo)(e.target.value)} aria-label="Hasta" className="md:w-36" />
        {hasFilters ? (
          <Button type="button" variant="ghost" onClick={clearAll} className="col-span-2 md:col-span-1"><X className="size-3.5" />Limpiar</Button>
        ) : <span className="hidden md:block" />}
      </div>

      {isLoading ? (
        <TableSkeleton cols={7} />
      ) : movements.length === 0 ? (
        <EmptyState
          icon={History}
          title="Sin movimientos"
          description="Aquí aparecerán las entradas, salidas, ajustes y transferencias de inventario."
          hasFilters={hasFilters}
          onClear={clearAll}
        />
      ) : (
        <div className={cn("flex flex-col gap-4 transition-opacity", isFetching && "opacity-60")}>
          {/* Móvil */}
          <ul className="divide-y rounded-lg border md:hidden">
            {movements.map((m) => (
              <li key={m.id} className="space-y-1.5 px-3.5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.item.name}</p>
                    <p className="text-xs text-muted-foreground"><Place m={m} /></p>
                  </div>
                  <div className="text-right text-sm"><SignedQty m={m} /></div>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <TypeTag m={m} />
                  <span>{formatDateTime(m.recordedAt)}</span>
                </div>
                {reference(m) && <p className="truncate text-xs text-muted-foreground">{reference(m)}</p>}
              </li>
            ))}
          </ul>

          {/* Tablet / escritorio */}
          <div className="hidden overflow-hidden rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Fecha</TableHead>
                  <TableHead>Insumo</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Almacén</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                  <TableHead className="hidden text-right lg:table-cell">Saldo</TableHead>
                  <TableHead className="hidden xl:table-cell">Referencia</TableHead>
                  <TableHead className="hidden lg:table-cell">Usuario</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(m.recordedAt)}</TableCell>
                    <TableCell className="font-medium">{m.item.name}</TableCell>
                    <TableCell><TypeTag m={m} /></TableCell>
                    <TableCell className="text-muted-foreground"><Place m={m} /></TableCell>
                    <TableCell className="text-right"><SignedQty m={m} /></TableCell>
                    <TableCell className="hidden text-right tabular-nums text-muted-foreground lg:table-cell">
                      {m.balanceAfter != null ? `${fmtQty(m.balanceAfter)} ${m.item.unit}` : "—"}
                    </TableCell>
                    <TableCell className="hidden max-w-56 truncate text-muted-foreground xl:table-cell">{reference(m) || "—"}</TableCell>
                    <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                      {m.user ? `${m.user.firstName} ${m.user.lastName}` : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {data && (
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>
                {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} de {data.total}
              </span>
              {data.pageCount > 1 && (
                <div className="flex items-center gap-1">
                  <Button type="button" variant="outline" size="icon" className="size-8" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Anterior">
                    <ArrowLeft className="size-3.5" />
                  </Button>
                  <span className="px-2 tabular-nums">{data.page} / {data.pageCount}</span>
                  <Button type="button" variant="outline" size="icon" className="size-8" disabled={page >= data.pageCount} onClick={() => setPage((p) => p + 1)} aria-label="Siguiente">
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {transferOpen && (
        <TransferDialog farmId={farmId} open initialFromId={whFilter} initialItemId={itemFilter} onOpenChange={setTransferOpen} />
      )}
    </div>
  );
}
