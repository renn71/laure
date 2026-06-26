"use client";

import { Fragment, useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive, ChevronDown, ChevronRight, LayoutGrid, List,
  Loader2, Plus, Search, SlidersHorizontal, Trash2, X,
} from "lucide-react";
import { useRouter } from "next/navigation";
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
import { INVENTORY_CATEGORIES, INVENTORY_CATEGORY_LABELS, MOVEMENT_TYPE_LABELS, MOVEMENT_TYPE_STYLES } from "../types";
import type { InventoryCategory, InventoryItem } from "../types";
import { deleteInventoryItem, listInventory, listMovements } from "../lib/api";
import { AddMovementDialog } from "./add-movement-dialog";
import { CreateItemDialog } from "./create-item-dialog";

// ���� Variants + helpers ����������������������������������������������������������������������������������������������������������������

const CATEGORY_VARIANT: Record<InventoryCategory, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  MEDICINE: "destructive", FOOD: "secondary", TOOL: "outline", OTHER: "outline",
};

type ViewMode = "table" | "grid";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

// ���� Sub-components ������������������������������������������������������������������������������������������������������������������������

function StockIndicator({ item }: { item: InventoryItem }) {
  if (item.minStock == null) return <span>{item.stock} {item.unit}</span>;
  if (item.stock === 0) return <span className="font-medium text-red-600">{item.stock} {item.unit} <span className="text-xs">(agotado)</span></span>;
  if (item.stock <= item.minStock) return <span className="font-medium text-amber-600">{item.stock} {item.unit} <span className="text-xs">(bajo mín.)</span></span>;
  return <span className="text-green-700">{item.stock} {item.unit}</span>;
}

function StockBadge({ item }: { item: InventoryItem }) {
  if (item.minStock == null) return <span className="text-sm font-semibold">{item.stock} {item.unit}</span>;
  if (item.stock === 0) return <span className="text-sm font-semibold text-red-600">{item.stock} {item.unit}</span>;
  if (item.stock <= item.minStock) return <span className="text-sm font-semibold text-amber-600">{item.stock} {item.unit}</span>;
  return <span className="text-sm font-semibold text-green-700">{item.stock} {item.unit}</span>;
}

function MovementHistory({ farmId, item }: { farmId: string; item: InventoryItem }) {
  const { data: movements = [], isLoading } = useQuery({
    queryKey: ["movements", farmId, item.id],
    queryFn: () => listMovements(farmId, item.id),
  });
  if (isLoading) return <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Cargando⬦</div>;
  if (movements.length === 0) return <p className="text-xs text-muted-foreground">Sin movimientos.</p>;
  return (
    <div className="divide-y rounded-md border text-sm">
      {movements.map((m) => (
        <div key={m.id} className="flex items-center justify-between gap-4 px-3 py-1.5">
          <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${MOVEMENT_TYPE_STYLES[m.type]}`}>{MOVEMENT_TYPE_LABELS[m.type]}</span>
          <span className="font-mono font-medium">{m.quantity} {item.unit}</span>
          {m.animal && <span className="text-xs text-muted-foreground">{m.animal.earTag}</span>}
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
          <DialogDescription>Se eliminará el ítem y todo su historial. Esta acción no se puede deshacer.</DialogDescription>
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

// ���� Grid components ����������������������������������������������������������������������������������������������������������������������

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
  item, farmId, isAdmin, onDelete,
}: {
  item: InventoryItem;
  farmId: string;
  isAdmin: boolean;
  onDelete: () => void;
}) {
  const stockColor =
    item.minStock == null ? "" :
    item.stock === 0 ? "border-red-300 dark:border-red-800" :
    item.stock <= item.minStock ? "border-amber-300 dark:border-amber-800" :
    "border-green-300 dark:border-green-800";

  return (
    <Card className={`flex flex-col ${stockColor}`}>
      <CardHeader className="px-3 pt-3 pb-1.5">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0">
            <CardTitle className="text-sm font-semibold truncate leading-tight">{item.name}</CardTitle>
            <CardDescription className="mt-1">
              <Badge variant={CATEGORY_VARIANT[item.category]} className="text-[10px] px-1.5 py-0">
                {INVENTORY_CATEGORY_LABELS[item.category]}
              </Badge>
            </CardDescription>
          </div>
          {isAdmin && (
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0 -mt-0.5 -mr-0.5 text-destructive hover:text-destructive" onClick={onDelete}>
              <Trash2 className="size-3" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 flex flex-col gap-2">
        <div>
          <StockBadge item={item} />
          {item.minStock != null && (
            <p className="text-[11px] text-muted-foreground">mín. {item.minStock} {item.unit}</p>
          )}
        </div>
        {item.notes && (
          <p className="text-xs text-muted-foreground line-clamp-1">{item.notes}</p>
        )}
        <div className="flex items-center justify-between pt-0.5 border-t gap-2">
          <AddMovementDialog farmId={farmId} item={item} isAdmin={isAdmin} />
          <span className="text-[11px] text-muted-foreground whitespace-nowrap">{formatDate(item.updatedAt)}</span>
        </div>
      </CardContent>
    </Card>
  );
}

// ���� Main page ����������������������������������������������������������������������������������������������������������������������������������

export function InventoryPage() {
  const router = useRouter();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const isAdmin = !!me && (me.platformLevel === "superadmin" || (!!farmId && me.memberships.some((m) => m.farmId === farmId && m.role === "FARM_ADMIN")));

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterCategories, setFilterCategories] = useState<InventoryCategory[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);

  const { data: items = [], isLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["inventory", farmId],
    queryFn: () => listInventory(farmId!),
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
      id: "expand", header: "", enableSorting: false,
      cell: ({ row }) => (
        <Button size="sm" variant="ghost" className="h-6 w-6 p-0"
          onClick={() => setExpandedId((p) => p === row.original.id ? null : row.original.id)}>
          {expandedId === row.original.id ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </Button>
      ),
    },
    {
      accessorKey: "name",
      header: ({ column }) => <SortableHeader column={column} title="Nombre" />,
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: "category",
      header: ({ column }) => <SortableHeader column={column} title="Categoría" />,
      cell: ({ row }) => <Badge variant={CATEGORY_VARIANT[row.original.category]}>{INVENTORY_CATEGORY_LABELS[row.original.category]}</Badge>,
    },
    {
      accessorKey: "stock",
      header: ({ column }) => <SortableHeader column={column} title="Stock" />,
      cell: ({ row }) => <StockIndicator item={row.original} />,
    },
    {
      id: "minStock", header: "Mínimo", enableSorting: false,
      cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.minStock != null ? `${row.original.minStock} ${row.original.unit}` : "�"}</span>,
    },
    {
      accessorKey: "updatedAt",
      header: ({ column }) => <SortableHeader column={column} title="Actualizado" />,
      cell: ({ row }) => <span className="text-muted-foreground text-sm whitespace-nowrap">{formatDate(row.original.updatedAt)}</span>,
    },
    {
      id: "actions", header: "", enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          {farmId && <AddMovementDialog farmId={farmId} item={row.original} isAdmin={isAdmin} />}
          {isAdmin && (
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => setDeleteTarget(row.original)}>
              <Trash2 className="size-3.5 text-destructive" />
            </Button>
          )}
        </div>
      ),
    },
  ], [expandedId, isAdmin, farmId]);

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
  function clearAll() { setSearch(""); setFilterCategories([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  const sortedRows = table.getRowModel().rows;

  if (meLoading) return null;
  if (!me) { router.push("/login"); return null; }
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      {lowStock.length > 0 && (
        <div className="rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-sm text-amber-800 dark:text-amber-300">
          <strong>Stock bajo:</strong> {lowStock.map((i) => `${i.name} (${i.stock} ${i.unit})`).join(", ")}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventario</h1>
          <p className="text-sm text-muted-foreground">{items.length} ítems en inventario</p>
        </div>
        {isAdmin && <CreateItemDialog farmId={farmId} />}
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input placeholder="Buscar por nombre o notas⬦" value={search} onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="pl-8" />
          {search && <button type="button" onClick={() => { setSearch(""); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(true)} className="shrink-0">
          <SlidersHorizontal className="mr-1.5 size-4" />Filtros
          {activeFilterCount > 0 && <span className="ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">{activeFilterCount}</span>}
        </Button>
        {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearAll} className="text-muted-foreground shrink-0"><X className="mr-1 size-3.5" /> Limpiar</Button>}
        <div className="flex-1" />
        <div className="flex items-center rounded-md border p-0.5 gap-0.5">
          <Button type="button" variant={viewMode === "table" ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => { setViewMode("table"); setExpandedId(null); }} title="Vista tabla">
            <List className="size-4" />
          </Button>
          <Button type="button" variant={viewMode === "grid" ? "secondary" : "ghost"} size="icon" className="h-7 w-7" onClick={() => { setViewMode("grid"); setExpandedId(null); }} title="Vista grilla">
            <LayoutGrid className="size-4" />
          </Button>
        </div>
      </div>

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
          action={isAdmin && <CreateItemDialog farmId={farmId} />}
        />
      ) : viewMode === "table" ? (
        <div className="rounded-md border">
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
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {sortedRows.map((row) => (
            <InventoryCard
              key={row.original.id}
              item={row.original}
              farmId={farmId!}
              isAdmin={isAdmin}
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

      {/* Filter drawer */}
      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Categoría</Label>
              <div className="space-y-1">
                {INVENTORY_CATEGORIES.map((cat) => (
                  <div key={cat} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterCategories((p) => p.includes(cat) ? p.filter((c) => c !== cat) : [...p, cat]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`ic-${cat}`} checked={filterCategories.includes(cat)} onCheckedChange={() => { setFilterCategories((p) => p.includes(cat) ? p.filter((c) => c !== cat) : [...p, cat]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`ic-${cat}`} className="cursor-pointer"><Badge variant={CATEGORY_VARIANT[cat]}>{INVENTORY_CATEGORY_LABELS[cat]}</Badge></Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => { setFilterCategories([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="w-full">Limpiar filtros</Button>
            <DrawerClose asChild><Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button></DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {deleteTarget && <DeleteItemDialog item={deleteTarget} farmId={farmId!} onClose={() => setDeleteTarget(null)} />}
    </div>
  );
}
