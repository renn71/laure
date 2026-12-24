"use client";

import { fmtQty } from "@/lib/format";
import { StockSectionTabs } from "./stock-section-tabs";
import { LoginRedirect } from "@/components/login-redirect";
import { Callout, ClearFiltersButton, FilterButton, FilterDrawer, FilterGroup, PageHeader, SearchField, StatusBadge, Toolbar, ViewToggle, type Tone, type ViewMode, RowActions } from "@/components/ds";
import { canMe } from "@/features/access/lib/can";
import { Fragment, useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Eye, Loader2, PackagePlus, Pencil, Trash2 } from "lucide-react";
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
import { INVENTORY_CATEGORIES, INVENTORY_CATEGORY_LABELS, MOVEMENT_PERMISSIONS, MOVEMENT_TYPE_LABELS, MOVEMENT_TYPE_STYLES } from "../types";
import type { InventoryCategory, InventoryItem } from "../types";
import { deleteInventoryItem, listInventory, listMovements } from "../lib/api";
import { AddMovementDialog } from "./add-movement-dialog";
import { CreateItemDialog } from "./create-item-dialog";
import { EditItemDialog } from "./edit-item-dialog";

//  Variants + helpers 

const CATEGORY_TONE: Record<InventoryCategory, Tone> = {
  MEDICINE: "danger", FOOD: "warning", TOOL: "neutral", OTHER: "neutral",
};

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

//  Sub-components 

function StockIndicator({ item }: { item: InventoryItem }) {
  if (item.minStock == null) return <span>{fmtQty(item.stock)} {item.unit}</span>;
  if (item.stock === 0) return <span className="font-medium text-danger-soft-foreground">{fmtQty(item.stock)} {item.unit} <span className="text-xs">(agotado)</span></span>;
  if (item.stock <= item.minStock) return <span className="font-medium text-warning-soft-foreground">{fmtQty(item.stock)} {item.unit} <span className="text-xs">(bajo mín.)</span></span>;
  return <span className="text-success-soft-foreground">{fmtQty(item.stock)} {item.unit}</span>;
}

function StockBadge({ item }: { item: InventoryItem }) {
  if (item.minStock == null) return <span className="text-sm font-semibold">{fmtQty(item.stock)} {item.unit}</span>;
  if (item.stock === 0) return <span className="text-sm font-semibold text-danger-soft-foreground">{fmtQty(item.stock)} {item.unit}</span>;
  if (item.stock <= item.minStock) return <span className="text-sm font-semibold text-warning-soft-foreground">{fmtQty(item.stock)} {item.unit}</span>;
  return <span className="text-sm font-semibold text-success-soft-foreground">{fmtQty(item.stock)} {item.unit}</span>;
}

function MovementHistory({ farmId, item }: { farmId: string; item: InventoryItem }) {
  const { data: movements = [], isLoading } = useQuery({
    queryKey: ["movements", farmId, item.id],
    queryFn: () => listMovements(farmId, item.id),
  });
  if (isLoading) return <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Cargando…</div>;
  if (movements.length === 0) return <p className="text-xs text-muted-foreground">Sin movimientos.</p>;
  return (
    <div className="divide-y rounded-lg border text-sm">
      {movements.map((m) => (
        <div key={m.id} className="flex items-center justify-between gap-4 px-3 py-1.5">
          <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${MOVEMENT_TYPE_STYLES[m.type]}`}>{MOVEMENT_TYPE_LABELS[m.type]}</span>
          <span className="font-mono font-medium">{fmtQty(m.quantity)} {item.unit}</span>
          {m.warehouse && (
            <span className="text-xs text-muted-foreground">
              {m.type === "TRANSFER_IN" && m.targetWarehouse ? `${m.targetWarehouse.name} → ` : ""}{m.warehouse.name}{m.type === "TRANSFER_OUT" && m.targetWarehouse ? ` → ${m.targetWarehouse.name}` : ""}
            </span>
          )}
          {m.animal && <span className="text-xs text-muted-foreground">{m.animal.earTag}</span>}
          {m.batch && <span className="text-xs text-muted-foreground">Lote {m.batch.code}</span>}
          {m.lotNumber && <span className="text-xs text-muted-foreground">Envase {m.lotNumber}</span>}
          {m.diagnosis && <span className="text-xs text-muted-foreground">{m.diagnosis}</span>}
          {m.notes && <span className="text-xs text-muted-foreground">{m.notes}</span>}
          <span className="ml-auto text-xs text-muted-foreground">{new Date(m.recordedAt).toLocaleDateString("es-BO")}</span>
        </div>
      ))}
    </div>
  );
}

function DeleteItemDialog({ item, farmId, onClose }: { item: InventoryItem; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteInventoryItem(farmId, item.id),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["inventory", farmId] }); toast.success("Ítem eliminado"); onClose(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Eliminar {item.name}</DialogTitle>
          <DialogDescription>Solo se puede eliminar un insumo sin movimientos registrados. Esta acción no se puede deshacer.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" variant="destructive" disabled={del.isPending} onClick={() => del.mutate()}>
            {del.isPending ? <Loader2 className="size-3.5 animate-spin" /> : "Eliminar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

//  Grid components 

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i} className="flex flex-col">
          <CardHeader className="px-3 pt-3 pb-1.5 space-y-1.5">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-16" />
          </CardHeader>
          <CardContent className="px-3 pb-3 flex flex-col gap-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-px w-full" />
            <div className="flex gap-1.5">
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-6 w-8" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function InventoryCard({
  item, onMovement, onEdit, onDelete,
}: {
  item: InventoryItem;
  onMovement: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const stockColor =
    item.minStock == null ? "" :
    item.stock === 0 ? "border-border" :
    item.stock <= item.minStock ? "border-border" :
    "border-border";

  return (
    <Card className={`flex flex-col ${stockColor}`}>
      <CardHeader className="px-3 pt-3 pb-1.5">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0">
            <CardTitle className="text-sm font-semibold truncate leading-tight">{item.name}</CardTitle>
            <CardDescription className="mt-1">
<StatusBadge tone={CATEGORY_TONE[item.category]}>{INVENTORY_CATEGORY_LABELS[item.category]}</StatusBadge>
            </CardDescription>
          </div>
          <RowActions
            className="-mr-1.5 -mt-1.5"
            actions={[
              { label: "Registrar movimiento", icon: <PackagePlus />, primary: true, permission: MOVEMENT_PERMISSIONS, onSelect: onMovement },
              { label: "Editar", icon: <Pencil />, permission: "warehouse.stock.edit", onSelect: onEdit },
              { label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "warehouse.stock.delete", onSelect: onDelete },
            ]}
          />
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 flex flex-col gap-2">
        <div>
          <StockBadge item={item} />
          {item.minStock != null && (
            <p className="text-[11px] text-muted-foreground">mín. {fmtQty(item.minStock)} {item.unit}</p>
          )}
        </div>
        {item.notes && (
          <p className="text-xs text-muted-foreground line-clamp-1">{item.notes}</p>
        )}
        <div className="flex items-center justify-end border-t pt-2">
          <span className="text-[11px] text-muted-foreground whitespace-nowrap">{formatDate(item.updatedAt)}</span>
        </div>
      </CardContent>
    </Card>
  );
}

//  Main page 

/** Con `category` la pantalla muestra solo esa categoría (p. ej. Medicamentos). */
export function InventoryPage({ category }: { category?: InventoryCategory }) {
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const canCreate = canMe(me, "warehouse.stock.create");

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterCategories, setFilterCategories] = useState<InventoryCategory[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [editTarget, setEditTarget] = useState<InventoryItem | null>(null);
  const [movementTarget, setMovementTarget] = useState<InventoryItem | null>(null);

  const { data: items = [], isLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["inventory", farmId, category ?? "all"],
    queryFn: () => listInventory(farmId!, category),
  });

  const lowStock = items.filter((i) => i.minStock != null && i.stock <= i.minStock);

  const filtered = useMemo(() => {
    let rows = items;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((i) => i.name.toLowerCase().includes(q) || (i.notes ?? "").toLowerCase().includes(q));
    }
    if (filterCategories.length > 0) rows = rows.filter((i) => filterCategories.includes(i.category));
    return rows;
  }, [items, search, filterCategories]);

  const columns = useMemo<ColumnDef<InventoryItem>[]>(() => [
    {
      accessorKey: "name",
      header: ({ column }) => <SortableHeader column={column} title="Nombre" />,
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: "category",
      header: ({ column }) => <SortableHeader column={column} title="Categoría" />,
      cell: ({ row }) => <StatusBadge tone={CATEGORY_TONE[row.original.category]}>{INVENTORY_CATEGORY_LABELS[row.original.category]}</StatusBadge>,
    },
    {
      accessorKey: "stock",
      header: ({ column }) => <SortableHeader column={column} title="Stock" />,
      cell: ({ row }) => <StockIndicator item={row.original} />,
    },
    {
      id: "minStock", header: "Mínimo", enableSorting: false,
      cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.minStock != null ? `${fmtQty(row.original.minStock)} ${row.original.unit}` : ""}</span>,
    },
    {
      accessorKey: "updatedAt",
      header: ({ column }) => <SortableHeader column={column} title="Actualizado" />,
      cell: ({ row }) => <span className="text-muted-foreground text-sm whitespace-nowrap">{formatDate(row.original.updatedAt)}</span>,
    },
    {
      id: "actions", header: "", enableSorting: false,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <RowActions
            actions={[
              { label: "Ver movimientos", icon: <Eye />, primary: true, onSelect: () => setExpandedId((p) => p === item.id ? null : item.id) },
              { label: "Registrar movimiento", icon: <PackagePlus />, primary: true, permission: MOVEMENT_PERMISSIONS, onSelect: () => setMovementTarget(item) },
              { label: "Editar", icon: <Pencil />, permission: "warehouse.stock.edit", onSelect: () => setEditTarget(item) },
              { label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "warehouse.stock.delete", onSelect: () => setDeleteTarget(item) },
            ]}
          />
        );
      },
    },
  ], []);

  const table = useReactTable({
    data: filtered, columns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); setExpandedId(null); },
    onPaginationChange: (p) => { setPagination(p); setExpandedId(null); },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const activeFilterCount = filterCategories.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0;
  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  function clearAll() { setSearch(""); setFilterCategories([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  const sortedRows = table.getRowModel().rows;

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      {lowStock.length > 0 && (
        <Callout tone="warning">
          <strong>Stock bajo:</strong> {lowStock.map((i) => `${i.name} (${fmtQty(i.stock)} ${i.unit})`).join(", ")}
        </Callout>
      )}

      {/* Header */}
      <PageHeader
        title={category === "MEDICINE" ? "Medicamentos" : "Inventario"}
        description={category === "MEDICINE" ? "Medicamentos y vacunas: stock, lotes, retiro y aplicaciones" : "Medicamentos, alimento y herramientas de la granja: stock, mínimos y movimientos"}
        actions={<>{canCreate && <CreateItemDialog farmId={farmId} />}</>}
      />

      <StockSectionTabs category={category}>
      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar por nombre o notas…" />
        <FilterButton count={activeFilterCount} onClick={() => setDrawerOpen(true)} />
        {hasFilters && <ClearFiltersButton onClick={clearAll} />}
        <div className="flex-1" />
        <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
          {items.length} ítem{items.length !== 1 ? "s" : ""}
        </span>
        <ViewToggle value={viewMode} onChange={(v) => { setViewMode(v); setExpandedId(null); }} />
      </Toolbar>

      {/* Content */}
      {isLoading ? (
        viewMode === "table" ? <TableSkeleton cols={columns.length} /> : <GridSkeleton />
      ) : sortedRows.length === 0 ? (
        <EmptyState
          icon={Archive}
          title="Sin ítems en inventario"
          description="Agrega medicamentos, alimentos y herramientas para hacer seguimiento del stock."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={canCreate && <CreateItemDialog farmId={farmId} />}
        />
      ) : viewMode === "table" ? (
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>{hg.headers.map((h) => <TableHead key={h.id}>{h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}</TableHead>)}</TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {sortedRows.map((row) => (
              <Fragment key={row.id}>
                <TableRow>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>
                {expandedId === row.original.id && (
                  <TableRow><TableCell colSpan={columns.length} className="bg-muted/40 px-4 pb-3 pt-0">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Historial de movimientos</p>
                    <MovementHistory farmId={farmId!} item={row.original} />
                  </TableCell></TableRow>
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {sortedRows.map((row) => (
            <InventoryCard
              key={row.original.id}
              item={row.original}
              onMovement={() => setMovementTarget(row.original)}
              onEdit={() => setEditTarget(row.original)}
              onDelete={() => setDeleteTarget(row.original)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && filtered.length > 0 && (
        <PaginationControls
          pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
          pageCount={table.getPageCount()} filteredCount={filtered.length}
          onPageChange={(p) => { setPagination((prev) => ({ ...prev, pageIndex: p })); setExpandedId(null); }}
          onPageSizeChange={(s) => { setPagination({ pageIndex: 0, pageSize: s }); setExpandedId(null); }}
        />
      )}

      </StockSectionTabs>

      <FilterDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onClear={() => { setFilterCategories([]); resetPage(); }}
      >
        <FilterGroup
          title="Categoría"
          options={INVENTORY_CATEGORIES}
          selected={filterCategories}
          onChange={(v) => { setFilterCategories(v); resetPage(); }}
          renderLabel={(c) => <StatusBadge tone={CATEGORY_TONE[c]}>{INVENTORY_CATEGORY_LABELS[c]}</StatusBadge>}
        />
      </FilterDrawer>

      {movementTarget && (
        <AddMovementDialog open onOpenChange={(v) => { if (!v) setMovementTarget(null); }} farmId={farmId} item={movementTarget} isAdmin={canMe(me, "warehouse.movements.create")} />
      )}
      {editTarget && <EditItemDialog item={editTarget} farmId={farmId!} onClose={() => setEditTarget(null)} />}
      {deleteTarget && <DeleteItemDialog item={deleteTarget} farmId={farmId!} onClose={() => setDeleteTarget(null)} />}
    </div>
  );
}
