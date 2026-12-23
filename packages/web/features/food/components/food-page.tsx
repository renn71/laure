"use client";

import { fmtQty } from "@/lib/format";
import { PageTabs } from "@/components/page-tabs";
import { RationCard } from "./ration-card";
import { useAccess } from "@/features/access/hooks/use-access";

import { LoginRedirect } from "@/components/login-redirect";
import { Callout, PageHeader, RowActions } from "@/components/ds";
import { Fragment, useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef, type Column, type Row,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowLeftRight, Eye, LayoutGrid, List, Loader2, PackageMinus, PackageX, Search, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { fetchMe } from "@/features/auth/lib/fetch-me";
import { BAG_STATUS_LABELS } from "../types";
import type { FoodBag, FoodBagStatus, StockProjectionEntry } from "../types";
import { addConsumption, getBag, getStockProjection, listBags, updateBag } from "../lib/api";
import { canMe } from "@/features/access/lib/can";
import { useWarehouses } from "@/features/warehouses/hooks/use-warehouses";
import { ALL_WAREHOUSES, WarehouseSelect } from "@/features/warehouses/components/warehouse-select";
import type { Warehouse } from "@/features/warehouses/types";

// ── Constants + helpers ──

const BAG_STATUSES: FoodBagStatus[] = ["SEALED", "OPEN", "EMPTY"];
const STATUS_VARIANT: Record<FoodBagStatus, "default" | "secondary" | "outline"> = {
  SEALED: "default", OPEN: "secondary", EMPTY: "outline",
};

type ViewMode = "table" | "grid";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

// ── Shared sub-components ──

function DaysRemainingBadge({ days }: { days: number | null }) {
  if (days === null) return <span className="text-xs text-muted-foreground">Sin datos</span>;
  if (days <= 3) return <Badge variant="destructive">{days}d</Badge>;
  if (days <= 7) return <span className="rounded border border-border bg-warning-soft px-1.5 py-0.5 text-xs font-medium text-warning-soft-foreground">{days}d</span>;
  return <span className="rounded border border-border bg-success-soft px-1.5 py-0.5 text-xs font-medium text-success-soft-foreground">{days}d</span>;
}

function AddConsumptionDialog({ farmId, bag, onClose }: { farmId: string; bag: FoodBag; onClose: () => void }) {
  const qc = useQueryClient();
  const [quantityKg, setQuantityKg] = useState("");
  const [notes, setNotes] = useState("");
  const save = useMutation({
    mutationFn: () => addConsumption(farmId, bag.id, { quantityKg: parseFloat(quantityKg), ...(notes.trim() ? { notes: notes.trim() } : {}) }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["food-bags", farmId] });
      await qc.invalidateQueries({ queryKey: ["food-projection", farmId] });
      toast.success("Consumo registrado"); onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Registrar consumo</DialogTitle>
          <DialogDescription>Bolsa #{bag.bagNumber} · {bag.item.name} ({fmtQty(bag.weightKg)} kg)</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Cantidad consumida (kg) *</Label>
            <Input type="number" min="0.01" step="0.01" value={quantityKg} onChange={(e) => setQuantityKg(e.target.value)} placeholder="Ej. 2.5" />
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Información adicional…" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={!quantityKg || isNaN(parseFloat(quantityKg)) || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Loader2 className="size-3.5 animate-spin" /> : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MoveBagDialog({ farmId, bag, warehouses, onClose }: { farmId: string; bag: FoodBag; warehouses: Warehouse[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [target, setTarget] = useState("");
  const move = useMutation({
    mutationFn: () => updateBag(farmId, bag.id, { warehouseId: target }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["food-bags", farmId] });
      await qc.invalidateQueries({ queryKey: ["inventory", farmId] });
      await qc.invalidateQueries({ queryKey: ["warehouses", farmId] });
      await qc.invalidateQueries({ queryKey: ["kardex", farmId] });
      toast.success("Bolsa trasladada");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false} className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Mover bolsa #{bag.bagNumber}</DialogTitle>
          <DialogDescription>
            {bag.item.name} · ahora en {bag.warehouse?.name ?? "sin almacén"}
            {bag.status === "SEALED" ? ". El stock del insumo se traslada con la bolsa." : "."}
          </DialogDescription>
        </DialogHeader>
        <WarehouseSelect warehouses={warehouses} value={target} onChange={setTarget} exclude={bag.warehouseId ?? undefined} placeholder="Almacén de destino" />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={!target || move.isPending} onClick={() => move.mutate()}>Mover</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type BagHandlers = { onHistory?: () => void; onConsume: () => void; onMove: () => void; onEmpty: () => void };

function BagActions({ bag, canMove, className, ...h }: BagHandlers & { bag: FoodBag; canMove: boolean; className?: string }) {
  const empty = bag.status === "EMPTY";
  return (
    <RowActions
      className={className}
      actions={[
        ...(h.onHistory ? [{ label: "Ver consumos", icon: <Eye />, primary: true, onSelect: h.onHistory }] : []),
        { label: "Registrar consumo", icon: <PackageMinus />, primary: true, hidden: empty, onSelect: h.onConsume },
        { label: "Mover a otro almacén", icon: <ArrowLeftRight />, hidden: empty || !canMove, onSelect: h.onMove },
        {
          label: "Marcar como vacía", icon: <PackageX />, destructive: true, hidden: empty, onSelect: h.onEmpty,
          confirm: { title: `¿Marcar la bolsa #${bag.bagNumber} como vacía?`, description: "Dejará de contar como alimento disponible." },
        },
      ]}
    />
  );
}

function BagConsumptions({ farmId, bagId }: { farmId: string; bagId: string }) {
  const { data: bag, isLoading } = useQuery({ queryKey: ["food-bag", farmId, bagId], queryFn: () => getBag(farmId, bagId) });
  if (isLoading) return <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Cargando…</div>;
  if (!bag?.consumptions?.length) return <p className="text-xs text-muted-foreground">Sin consumos registrados.</p>;
  return (
    <div className="divide-y rounded-lg border text-sm">
      {bag.consumptions.map((c) => (
        <div key={c.id} className="flex items-center justify-between gap-4 px-3 py-1.5">
          <span className="font-mono font-medium">{fmtQty(c.quantityKg)} kg</span>
          {c.notes && <span className="text-xs text-muted-foreground">{c.notes}</span>}
          <span className="ml-auto text-xs text-muted-foreground">{new Date(c.recordedAt).toLocaleDateString("es-BO")}</span>
        </div>
      ))}
    </div>
  );
}

// ── Grid components ──

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i} className="flex flex-col">
          <CardHeader className="px-3 pt-3 pb-1.5 space-y-1.5">
            <Skeleton className="h-5 w-12" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-16" />
          </CardHeader>
          <CardContent className="px-3 pb-3 flex flex-col gap-2">
            <Skeleton className="h-4 w-14" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-px w-full" />
            <div className="flex gap-1.5">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-7 w-14" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function BagCard({ bag, warehouses, canMove, ...handlers }: BagHandlers & { bag: FoodBag; warehouses: Warehouse[]; canMove: boolean }) {
  const statusBorder: Record<FoodBagStatus, string> = {
    SEALED: "",
    OPEN: "border-border",
    EMPTY: "border-muted opacity-60",
  };

  return (
    <Card className={`flex flex-col ${statusBorder[bag.status]}`}>
      <CardHeader className="px-3 pt-3 pb-1.5">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0">
            <CardTitle className="font-mono text-base font-bold leading-tight">
              #{bag.bagNumber}
            </CardTitle>
            <CardDescription className="text-xs truncate mt-0.5">{bag.item.name}</CardDescription>
            {warehouses.length > 1 && bag.warehouse && (
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{bag.warehouse.name}</p>
            )}
            <div className="mt-1">
              <Badge variant={STATUS_VARIANT[bag.status]} className="text-[10px] px-1.5 py-0">
                {BAG_STATUS_LABELS[bag.status]}
              </Badge>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm font-semibold">{fmtQty(bag.weightKg)} kg</p>
            <p className="text-[11px] text-muted-foreground">{bag.item.unit}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 flex flex-col gap-2">
        {bag.openedAt && (
          <p className="text-[11px] text-muted-foreground">
            Abierta: {formatDate(bag.openedAt)}
          </p>
        )}
        {bag.notes && (
          <p className="text-xs text-muted-foreground line-clamp-1">{bag.notes}</p>
        )}
        <div className="mt-auto flex justify-end border-t pt-1">
          <BagActions bag={bag} canMove={canMove} className="-mr-1.5" {...handlers} />
        </div>
      </CardContent>
    </Card>
  );
}

// ── Projection table ──

function ProjectionTable({ farmId }: { farmId: string }) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const { data = [], isLoading } = useQuery({
    queryKey: ["food-projection", farmId],
    queryFn: () => getStockProjection(farmId),
    refetchInterval: 60_000,
  });
  const columns = useMemo<ColumnDef<StockProjectionEntry>[]>(() => [
    { id: "bag", accessorKey: "bagNumber", header: ({ column }) => <SortableHeader column={column} title="#" />, cell: ({ row }) => <span className="font-mono">#{row.original.bagNumber}</span> },
    { id: "item", accessorFn: (r) => r.item.name, header: ({ column }) => <SortableHeader column={column} title="Alimento" />, cell: ({ row }) => <span className="font-medium">{row.original.item.name}</span> },
    { id: "status", accessorKey: "status", header: ({ column }) => <SortableHeader column={column} title="Estado" />, cell: ({ row }) => <Badge variant={STATUS_VARIANT[row.original.status]}>{BAG_STATUS_LABELS[row.original.status]}</Badge> },
    { id: "weight", accessorKey: "weightKg", header: ({ column }) => <SortableHeader column={column} title="Peso (kg)" />, cell: ({ row }) => <span>{fmtQty(row.original.weightKg)} kg</span> },
    { id: "consumption", accessorKey: "dailyConsumptionKg", header: ({ column }) => <SortableHeader column={column} title="Consumo/día" />, cell: ({ row }) => <span className="text-sm">{row.original.dailyConsumptionKg > 0 ? `${row.original.dailyConsumptionKg} kg` : "—"}</span> },
    { id: "days", accessorKey: "estimatedDaysRemaining", header: ({ column }) => <SortableHeader column={column} title="Días rest." />, cell: ({ row }) => <DaysRemainingBadge days={row.original.estimatedDaysRemaining} /> },
  ], []);
  const table = useReactTable({ data, columns, state: { sorting }, onSortingChange: setSorting, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel() });

  if (isLoading) return <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Calculando proyección…</div>;
  if (data.length === 0) return <EmptyState icon={Archive} title="Sin proyección" description="No hay bolsas activas para proyectar el stock." hasFilters={false} onClear={() => {}} />;

  const critical = data.filter((e) => e.estimatedDaysRemaining !== null && e.estimatedDaysRemaining <= 3);
  return (
    <div className="space-y-3">
      {critical.length > 0 && (
        <Callout tone="danger">
          <strong>Alerta:</strong> {critical.map((e) => `Bolsa #${e.bagNumber} ${e.item.name} (${e.estimatedDaysRemaining}d)`).join(", ")}
        </Callout>
      )}
      <Table>
        <TableHeader>{table.getHeaderGroups().map((hg) => <TableRow key={hg.id}>{hg.headers.map((h) => <TableHead key={h.id}>{h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}</TableHead>)}</TableRow>)}</TableHeader>
        <TableBody>{table.getRowModel().rows.map((row) => <TableRow key={row.id}>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </div>
  );
}

// ── Main page ──

export function FoodPage() {
  const { isOn } = useAccess();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterStatuses, setFilterStatuses] = useState<FoodBagStatus[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [warehouseFilter, setWarehouseFilter] = useState(ALL_WAREHOUSES);
  const { warehouses } = useWarehouses(farmId);
  const multiWarehouse = warehouses.filter((w) => w.isActive).length > 1;
  const canMove = canMe(me, "warehouse.manage") && multiWarehouse;
  const [consumeTarget, setConsumeTarget] = useState<FoodBag | null>(null);
  const [moveTarget, setMoveTarget] = useState<FoodBag | null>(null);
  const qc = useQueryClient();
  const { mutate: markEmpty } = useMutation({
    mutationFn: (id: string) => updateBag(farmId!, id, { status: "EMPTY" }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["food-bags", farmId] });
      await qc.invalidateQueries({ queryKey: ["food-projection", farmId] });
      toast.success("Bolsa marcada como vacía");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { data: bags = [], isLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["food-bags", farmId],
    queryFn: () => listBags(farmId!),
  });

  const filtered = useMemo(() => {
    let rows = bags;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((b) => b.item.name.toLowerCase().includes(q) || String(b.bagNumber).includes(q));
    }
    if (filterStatuses.length > 0) rows = rows.filter((b) => filterStatuses.includes(b.status));
    if (warehouseFilter !== ALL_WAREHOUSES) rows = rows.filter((b) => b.warehouseId === warehouseFilter);
    return rows;
  }, [bags, search, filterStatuses, warehouseFilter]);

  const bagColumns = useMemo<ColumnDef<FoodBag>[]>(() => [
    { accessorKey: "bagNumber", header: ({ column }) => <SortableHeader column={column} title="#" />, cell: ({ row }) => <span className="font-mono font-medium">#{row.original.bagNumber}</span> },
    { id: "item", accessorFn: (r) => r.item.name, header: ({ column }) => <SortableHeader column={column} title="Alimento" />, cell: ({ row }) => <span>{row.original.item.name}</span> },
    ...(multiWarehouse
      ? [{ id: "warehouse", accessorFn: (r: FoodBag) => r.warehouse?.name ?? "", header: ({ column }: { column: Column<FoodBag> }) => <SortableHeader column={column} title="Almacén" />, cell: ({ row }: { row: Row<FoodBag> }) => <span className="text-muted-foreground">{row.original.warehouse?.name ?? "—"}</span> } as ColumnDef<FoodBag>]
      : []),
    { accessorKey: "status", header: ({ column }) => <SortableHeader column={column} title="Estado" />, cell: ({ row }) => <Badge variant={STATUS_VARIANT[row.original.status]}>{BAG_STATUS_LABELS[row.original.status]}</Badge> },
    { accessorKey: "weightKg", header: ({ column }) => <SortableHeader column={column} title="Peso (kg)" />, cell: ({ row }) => <span>{fmtQty(row.original.weightKg)} kg</span> },
    { accessorKey: "openedAt", header: ({ column }) => <SortableHeader column={column} title="Abierta" />, cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.openedAt ? formatDate(row.original.openedAt) : "—"}</span> },
    {
      id: "actions", header: "", enableSorting: false,
      cell: ({ row }) => (
        <BagActions
          bag={row.original}
          canMove={canMove}
          onHistory={() => setExpandedId((p) => p === row.original.id ? null : row.original.id)}
          onConsume={() => setConsumeTarget(row.original)}
          onMove={() => setMoveTarget(row.original)}
          onEmpty={() => markEmpty(row.original.id)}
        />
      ),
    },
  ], [multiWarehouse, canMove, markEmpty]);

  const bagTable = useReactTable({
    data: filtered, columns: bagColumns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); setExpandedId(null); },
    onPaginationChange: (p) => { setPagination(p); setExpandedId(null); },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const sortedRows = bagTable.getRowModel().rows;
  const activeFilterCount = filterStatuses.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0 || warehouseFilter !== ALL_WAREHOUSES;
  const activeCount = bags.filter((b) => b.status !== "EMPTY").length;
  function clearAll() { setSearch(""); setFilterStatuses([]); setWarehouseFilter(ALL_WAREHOUSES); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Alimento"
        description={<>Bolsas de alimento, consumo diario y proyección · {activeCount} activas</>}
      />

      <PageTabs
        tabs={[
          { value: "bolsas", label: "Bolsas", content: <>
          {/* Toolbar */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input placeholder="Buscar por alimento o nº bolsa…" value={search} onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="pl-8" />
              {search && <button type="button" onClick={() => { setSearch(""); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(true)} className="shrink-0">
              <SlidersHorizontal className="mr-1.5 size-4" />Filtros
              {activeFilterCount > 0 && <span className="ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">{activeFilterCount}</span>}
            </Button>
            {multiWarehouse && (
              <WarehouseSelect
                warehouses={warehouses}
                value={warehouseFilter}
                onChange={(v) => { setWarehouseFilter(v); setPagination((p) => ({ ...p, pageIndex: 0 })); }}
                allowAll
                className="hidden w-48 shrink-0 sm:flex"
              />
            )}
            {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearAll} className="text-muted-foreground shrink-0"><X className="mr-1 size-3.5" /> Limpiar</Button>}
            <div className="flex-1" />
            <div className="flex items-center rounded-md border p-0.5 gap-0.5">
              <Button type="button" variant={viewMode === "table" ? "secondary" : "ghost"} size="icon" className="h-7 w-7"
                onClick={() => { setViewMode("table"); setExpandedId(null); }} title="Vista tabla">
                <List className="size-4" />
              </Button>
              <Button type="button" variant={viewMode === "grid" ? "secondary" : "ghost"} size="icon" className="h-7 w-7"
                onClick={() => { setViewMode("grid"); setExpandedId(null); }} title="Vista grilla">
                <LayoutGrid className="size-4" />
              </Button>
            </div>
          </div>

          {/* Content */}
          {isLoading ? (
            viewMode === "table" ? <TableSkeleton cols={bagColumns.length} /> : <GridSkeleton />
          ) : sortedRows.length === 0 ? (
            <EmptyState
              icon={Archive}
              title="Sin bolsas de alimento"
              description="Registra una entrada de alimento en Inventario para ver las bolsas aquí."
              hasFilters={hasFilters}
              onClear={clearAll}
            />
          ) : viewMode === "table" ? (
            <Table>
              <TableHeader>{bagTable.getHeaderGroups().map((hg) => <TableRow key={hg.id}>{hg.headers.map((h) => <TableHead key={h.id}>{h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}</TableHead>)}</TableRow>)}</TableHeader>
              <TableBody>
                {sortedRows.map((row) => (
                  <Fragment key={row.id}>
                    <TableRow>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>
                    {expandedId === row.original.id && (
                      <TableRow><TableCell colSpan={bagColumns.length} className="bg-muted/40 px-4 pb-3 pt-0">
                        <p className="mb-2 text-xs font-medium text-muted-foreground">Consumos registrados</p>
                        <BagConsumptions farmId={farmId!} bagId={row.original.id} />
                      </TableCell></TableRow>
                    )}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {sortedRows.map((row) => (
                <BagCard
                  key={row.original.id}
                  bag={row.original}
                  warehouses={warehouses}
                  canMove={canMove}
                  onConsume={() => setConsumeTarget(row.original)}
                  onMove={() => setMoveTarget(row.original)}
                  onEmpty={() => markEmpty(row.original.id)}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {!isLoading && filtered.length > 0 && (
            <PaginationControls
              pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
              pageCount={bagTable.getPageCount()} filteredCount={filtered.length}
              onPageChange={(p) => { setPagination((prev) => ({ ...prev, pageIndex: p })); setExpandedId(null); }}
              onPageSizeChange={(s) => { setPagination({ pageIndex: 0, pageSize: s }); setExpandedId(null); }}
            />
          )}
          </> },
          { value: "proyeccion", label: "Proyección de stock", content: <ProjectionTable farmId={farmId} /> },
          { value: "racion", label: "Ración esperada y real", hidden: !isOn("ration"), content: <RationCard showEmpty /> },
        ]}
      />

      {consumeTarget && <AddConsumptionDialog farmId={farmId} bag={consumeTarget} onClose={() => setConsumeTarget(null)} />}
      {moveTarget && <MoveBagDialog farmId={farmId} bag={moveTarget} warehouses={warehouses} onClose={() => setMoveTarget(null)} />}

      {/* Filter drawer */}
      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Estado de bolsa</Label>
              <div className="space-y-1">
                {BAG_STATUSES.map((status) => (
                  <div key={status} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`fs-${status}`} checked={filterStatuses.includes(status)} onCheckedChange={() => { setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`fs-${status}`} className="cursor-pointer"><Badge variant={STATUS_VARIANT[status]}>{BAG_STATUS_LABELS[status]}</Badge></Label>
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
    </div>
  );
}
