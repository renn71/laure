"use client";

import { fmtQty } from "@/lib/format";
import { LoginRedirect } from "@/components/login-redirect";
import { PageHeader } from "@/components/ds";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight, Check, History, MapPin, MoreHorizontal, Pencil, Plus, Power, Star, Trash2, User, Users, Warehouse as WarehouseIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useAccess } from "@/features/access/hooks/use-access";
import { canMe } from "@/features/access/lib/can";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { INVENTORY_CATEGORY_LABELS } from "@/features/inventory/types";
import { deleteWarehouse, getValuation, getWarehouse, setDefaultWarehouse, updateWarehouse, updateWarehouseMinStock } from "../lib/api";
import { useInventoryContext, useWarehouses } from "../hooks/use-warehouses";
import { bob, type Warehouse, type WarehouseStockRow } from "../types";
import { TransferDialog } from "./transfer-dialog";
import { WarehouseFormDialog } from "./warehouse-form-dialog";

function Tag({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "primary" | "muted" }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-[6px] px-2 py-0.5 text-[11px] font-medium leading-4",
        tone === "primary" && "bg-success-soft text-success-soft-foreground",
        tone === "neutral" && "bg-muted text-foreground/70",
        tone === "muted" && "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

function fullName(p: { firstName: string; lastName: string } | null) {
  return p ? `${p.firstName} ${p.lastName}`.trim() : null;
}

// ── Detalle ───────────────────────────────────────────────────────────────────

function MinStockCell({ farmId, row, canManage }: { farmId: string; row: WarehouseStockRow; canManage: boolean }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(row.minStock?.toString() ?? "");
  const save = useMutation({
    mutationFn: () => updateWarehouseMinStock(farmId, row.warehouseId, row.itemId, value === "" ? null : Number(value)),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["warehouse", farmId, row.warehouseId] });
      await qc.invalidateQueries({ queryKey: ["warehouses", farmId] });
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!canManage) return <span className="text-muted-foreground">{row.minStock != null ? fmtQty(row.minStock) : "—"}</span>;
  if (!editing) {
    return (
      <button type="button" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => setEditing(true)}>
        {row.minStock != null ? fmtQty(row.minStock) : "Definir"}
      </button>
    );
  }
  return (
    <form className="flex items-center justify-end gap-1" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Input type="number" min="0" step="any" value={value} onChange={(e) => setValue(e.target.value)} className="h-7 w-20 text-right" autoFocus />
      <Button type="submit" size="icon" variant="ghost" className="size-7" disabled={save.isPending} aria-label="Guardar mínimo">
        <Check className="size-3.5" />
      </Button>
    </form>
  );
}

function WarehouseDetailSheet({
  farmId, warehouse, onClose, onTransfer,
}: {
  farmId: string;
  warehouse: Warehouse;
  onClose: () => void;
  onTransfer: () => void;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["warehouse", farmId, warehouse.id],
    queryFn: () => getWarehouse(farmId, warehouse.id),
  });
  const { can } = useAccess();
  const rows = (data?.stocks ?? []).filter((s) => s.quantity !== 0 || s.minStock != null);
  const bags = data?.foodBags ?? {};

  return (
    <Sheet open onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b px-5 py-4">
          <div className="flex items-center gap-2">
            <SheetTitle className="text-base">{warehouse.name}</SheetTitle>
            {warehouse.isDefault && <Tag tone="primary">Principal</Tag>}
            {!warehouse.isActive && <Tag tone="muted">Inactivo</Tag>}
          </div>
          <SheetDescription className="text-[13px]">
            {[warehouse.code, warehouse.location].filter(Boolean).join(" · ") || "Sin ubicación registrada"}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {(bags.SEALED || bags.OPEN) ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Bolsas selladas</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{bags.SEALED ?? 0}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Bolsas abiertas</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{bags.OPEN ?? 0}</p>
              </div>
            </div>
          ) : null}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">Existencias</p>
              {can("warehouse.movements.view") && (
                <Link href={`/almacen/movimientos?almacen=${warehouse.id}`} className="text-xs text-muted-foreground hover:text-foreground">
                  Ver movimientos →
                </Link>
              )}
            </div>
            {isLoading ? (
              <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
            ) : rows.length === 0 ? (
              <p className="rounded-lg border border-dashed py-8 text-center text-[13px] text-muted-foreground">Este almacén está vacío.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Insumo</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Mínimo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const low = r.minStock != null && r.quantity <= r.minStock;
                    return (
                      <TableRow key={r.id}>
                        <TableCell>
                          <p className="font-medium">{r.item.name}</p>
                          <p className="text-xs text-muted-foreground">{INVENTORY_CATEGORY_LABELS[r.item.category]}</p>
                        </TableCell>
                        <TableCell className={cn("text-right tabular-nums", low && "font-medium text-warning-soft-foreground")}>
                          {fmtQty(r.quantity)} <span className="text-muted-foreground">{r.item.unit}</span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <MinStockCell farmId={farmId} row={r} canManage={can("warehouse.places.edit")} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>

          {warehouse.description && (
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">Descripción</p>
              <p className="text-[13px]">{warehouse.description}</p>
            </div>
          )}
        </div>

        {can("warehouse.transfers.create") && warehouse.isActive && (
          <div className="border-t px-5 py-3">
            <Button type="button" variant="outline" className="w-full" onClick={onTransfer}>
              <ArrowLeftRight className="size-3.5" />Transferir desde este almacén
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ── Tarjeta ───────────────────────────────────────────────────────────────────

function WarehouseCard({
  warehouse, valueBob, onOpen, onEdit, onDefault, onToggleActive, onDelete,
}: {
  warehouse: Warehouse;
  valueBob?: number | null;
  onOpen: () => void;
  onEdit: () => void;
  onDefault: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}) {
  const { can } = useAccess();
  const canEdit = can("warehouse.places.edit");
  const canDelete = can("warehouse.places.delete");
  const responsible = fullName(warehouse.responsible);
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter") onOpen(); }}
      className={cn("flex cursor-pointer flex-col gap-4 p-4 transition-colors hover:border-foreground/15", !warehouse.isActive && "opacity-60")}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <WarehouseIcon className="size-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{warehouse.name}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {warehouse.isDefault && <Tag tone="primary">Principal</Tag>}
              {!warehouse.isActive && <Tag tone="muted">Inactivo</Tag>}
              {warehouse.code && <Tag>{warehouse.code}</Tag>}
            </div>
          </div>
        </div>
        {(canEdit || canDelete) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
              <Button type="button" variant="ghost" size="icon" className="-mr-1.5 -mt-1.5 size-8" aria-label="Acciones">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52" onClick={(e) => e.stopPropagation()}>
              {canEdit && <DropdownMenuItem onSelect={onEdit}><Pencil />Editar</DropdownMenuItem>}
              {can("warehouse.movements.view") && (
                <DropdownMenuItem asChild>
                  <Link href={`/almacen/movimientos?almacen=${warehouse.id}`}><History />Ver movimientos</Link>
                </DropdownMenuItem>
              )}
              {canEdit && !warehouse.isDefault && warehouse.isActive && (
                <DropdownMenuItem onSelect={onDefault}><Star />Marcar como principal</DropdownMenuItem>
              )}
              {!warehouse.isDefault && (
                <>
                  <DropdownMenuSeparator />
                  {canEdit && <DropdownMenuItem onSelect={onToggleActive}><Power />{warehouse.isActive ? "Desactivar" : "Activar"}</DropdownMenuItem>}
                  {canDelete && (
                    <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive [&_svg]:text-destructive">
                      <Trash2 />Eliminar
                    </DropdownMenuItem>
                  )}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="space-y-1.5 text-xs text-muted-foreground">
        <p className="flex items-center gap-2"><MapPin className="size-3.5 shrink-0" /><span className="truncate">{warehouse.location ?? "Sin ubicación"}</span></p>
        <p className="flex items-center gap-2"><User className="size-3.5 shrink-0" /><span className="truncate">{responsible ?? "Sin responsable"}</span></p>
        {warehouse.members.length > 0 && (
          <p className="flex items-center gap-2">
            <Users className="size-3.5 shrink-0" />
            <span className="truncate">{warehouse.members.map((m) => m.firstName).join(", ")}</span>
          </p>
        )}
      </div>

      <div className={cn("mt-auto grid border-t pt-3", valueBob != null ? "grid-cols-3" : "grid-cols-2")}>
        <div>
          <p className="text-lg font-semibold tabular-nums">{warehouse.itemCount ?? 0}</p>
          <p className="text-xs text-muted-foreground">insumos con stock</p>
        </div>
        <div>
          <p className={cn("text-lg font-semibold tabular-nums", (warehouse.lowStockCount ?? 0) > 0 && "text-warning-soft-foreground")}>
            {warehouse.lowStockCount ?? 0}
          </p>
          <p className="text-xs text-muted-foreground">bajo mínimo</p>
        </div>
        {valueBob != null && (
          <div>
            <p className="truncate text-lg font-semibold tabular-nums">{bob(valueBob)}</p>
            <p className="text-xs text-muted-foreground">valor</p>
          </div>
        )}
      </div>
    </Card>
  );
}

// ── Página ────────────────────────────────────────────────────────────────────

export function WarehousesPage() {
  const qc = useQueryClient();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const canCreate = canMe(me, "warehouse.places.create");
  const { warehouses, isLoading } = useWarehouses(farmId);
  const { settings } = useInventoryContext(farmId);
  const canSeeValue = !!settings?.showValuation && canMe(me, "warehouse.stock.costs");
  const { data: valuation } = useQuery({
    enabled: !!farmId && canSeeValue,
    queryKey: ["valuation", farmId],
    queryFn: () => getValuation(farmId!),
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Warehouse | null>(null);
  const [detail, setDetail] = useState<Warehouse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Warehouse | null>(null);
  const [transferFrom, setTransferFrom] = useState<string | null>(null);

  const refresh = () => Promise.all([
    qc.invalidateQueries({ queryKey: ["warehouses", farmId] }),
    qc.invalidateQueries({ queryKey: ["warehouse", farmId] }),
  ]);

  const makeDefault = useMutation({
    mutationFn: (w: Warehouse) => setDefaultWarehouse(farmId!, w.id),
    onSuccess: async (w) => { await refresh(); toast.success(`${w.name} es ahora el almacén principal`); },
    onError: (e: Error) => toast.error(e.message),
  });
  const toggleActive = useMutation({
    mutationFn: (w: Warehouse) => updateWarehouse(farmId!, w.id, { isActive: !w.isActive }),
    onSuccess: async (w) => { await refresh(); toast.success(w.isActive ? "Almacén activado" : "Almacén desactivado"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (w: Warehouse) => deleteWarehouse(farmId!, w.id),
    onSuccess: async (r) => {
      await refresh();
      toast.success(r.deleted ? "Almacén eliminado" : "El almacén tiene historial: se desactivó en lugar de eliminarse");
      setDeleteTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  const activeCount = warehouses.filter((w) => w.isActive).length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Almacenes"
        description="Lugares donde se guardan insumos, medicinas y alimento"
        actions={<>{canMe(me, "warehouse.transfers.create") && activeCount > 1 && (
            <Button type="button" variant="outline" onClick={() => setTransferFrom("")} className="px-2.5 sm:px-3.5" aria-label="Transferir">
              <ArrowLeftRight className="size-3.5" /><span className="hidden sm:inline">Transferir</span>
            </Button>
          )}
          {canCreate && (
            <Button type="button" onClick={() => { setEditTarget(null); setFormOpen(true); }}>
              <Plus className="size-3.5" />Nuevo<span className="hidden sm:inline"> almacén</span>
            </Button>
          )}</>}
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-lg" />)}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {warehouses.map((w) => (
            <WarehouseCard
              key={w.id}
              warehouse={w}
              valueBob={canSeeValue ? valuation?.byWarehouse.find((v) => v.warehouseId === w.id)?.valueBob ?? null : undefined}
              onOpen={() => setDetail(w)}
              onEdit={() => { setEditTarget(w); setFormOpen(true); }}
              onDefault={() => makeDefault.mutate(w)}
              onToggleActive={() => toggleActive.mutate(w)}
              onDelete={() => setDeleteTarget(w)}
            />
          ))}
          {canCreate && (
            <button
              type="button"
              onClick={() => { setEditTarget(null); setFormOpen(true); }}
              className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-[13px] text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground"
            >
              <Plus className="size-4" />Agregar almacén
            </button>
          )}
        </div>
      )}

      {formOpen && (
        <WarehouseFormDialog
          key={editTarget?.id ?? "new"}
          farmId={farmId}
          warehouse={editTarget}
          open={formOpen}
          onOpenChange={(v) => { setFormOpen(v); if (!v) setEditTarget(null); }}
        />
      )}

      {detail && (
        <WarehouseDetailSheet
          farmId={farmId}
          warehouse={warehouses.find((w) => w.id === detail.id) ?? detail}
          onClose={() => setDetail(null)}
          onTransfer={() => { setTransferFrom(detail.id); setDetail(null); }}
        />
      )}

      {transferFrom !== null && (
        <TransferDialog
          farmId={farmId}
          open
          initialFromId={transferFrom || undefined}
          onOpenChange={(v) => { if (!v) setTransferFrom(null); }}
        />
      )}

      {deleteTarget && (
        <Dialog open onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>Eliminar {deleteTarget.name}</DialogTitle>
              <DialogDescription>
                Solo se puede eliminar un almacén sin stock. Si tiene movimientos registrados se desactivará para conservar el historial.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
              <Button type="button" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(deleteTarget)}>Eliminar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
