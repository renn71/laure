"use client";

import { Fragment, useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft, Ban, Clock, Heart, LayoutGrid, List,
  Pencil, QrCode, Scale, Search, SlidersHorizontal, Trash2, X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { fetchMe } from "@/features/auth/lib/fetch-me";
import { deleteAnimal, listAnimals, transitionStatus } from "../lib/api";
import { ANIMAL_STATUS_LABELS, ANIMAL_TYPE_LABELS, ANIMAL_TYPES, ANIMAL_STATUSES } from "../types";
import type { AnimalRow, AnimalStatus, AnimalType } from "../types";
import { AnimalLocationHistory } from "./animal-location-history";
import { AnimalQrDialog } from "./animal-qr-dialog";
import { AnimalWeightHistory } from "./animal-weight-history";
import { CreateAnimalDialog } from "./create-animal-dialog";
import { EditAnimalDialog } from "./edit-animal-dialog";
import { MotherDetailDialog } from "./mother-detail-dialog";
import { MoveToPenDialog } from "./move-to-pen-dialog";

// ── Variants ──────────────────────────────────────────────────────────────────

const STATUS_VARIANT: Record<AnimalStatus, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  ALIVE: "success", DEAD: "outline", SOLD: "default", DISCARDED: "secondary",
};
const TYPE_VARIANT: Record<AnimalType, "default" | "secondary" | "outline"> = {
  MOTHER: "default", PIGLET: "secondary", BOAR: "outline",
};

type ViewMode = "table" | "grid";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

// ── Dialogs ───────────────────────────────────────────────────────────────────

function StatusDialog({ animal, farmId, onClose }: { animal: AnimalRow; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [target, setTarget] = useState<"DEAD" | "SOLD" | "DISCARDED">("SOLD");
  const TARGETS: Array<"DEAD" | "SOLD" | "DISCARDED"> = ["DEAD", "SOLD", "DISCARDED"];
  const save = useMutation({
    mutationFn: () => transitionStatus(farmId, animal.id, { status: target }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["animals", farmId] });
      await qc.invalidateQueries({ queryKey: ["barn", farmId] });
      toast.success(`Animal marcado como ${ANIMAL_STATUS_LABELS[target].toLowerCase()}`);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Cambiar estado de {animal.earTag}</DialogTitle>
          <DialogDescription>Esta acción es irreversible. El animal dejará su jaula actual.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Nuevo estado</Label>
            <Select value={target} onValueChange={(v) => setTarget(v as typeof target)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TARGETS.map((s) => <SelectItem key={s} value={s}>{ANIMAL_STATUS_LABELS[s]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" variant="destructive" disabled={save.isPending} onClick={() => save.mutate()}>Confirmar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ animal, farmId, onClose }: { animal: AnimalRow; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteAnimal(farmId, animal.id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["animals", farmId] });
      if (animal.penId) await qc.invalidateQueries({ queryKey: ["barn", farmId] });
      toast.success("Animal eliminado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Eliminar {animal.earTag}</DialogTitle>
          <DialogDescription>Se eliminará el registro y todo su historial. Esta acción no se puede deshacer.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" variant="destructive" disabled={del.isPending} onClick={() => del.mutate()}>Eliminar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Grid components ───────────────────────────────────────────────────────────

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i} className="flex flex-col">
          <CardHeader className="px-3 pt-3 pb-1.5 space-y-1.5">
            <Skeleton className="h-5 w-20" />
            <div className="flex gap-1">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-4 w-12" />
            </div>
          </CardHeader>
          <CardContent className="px-3 pb-3 flex flex-col gap-2">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-px w-full" />
            <div className="flex justify-between">
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-16" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function AnimalCard({
  animal, isAdmin,
  onEdit, onMove, onStatus, onDelete, onQr, onDetail,
}: {
  animal: AnimalRow;
  isAdmin: boolean;
  onEdit: () => void;
  onMove: () => void;
  onStatus: () => void;
  onDelete: () => void;
  onQr: () => void;
  onDetail?: () => void;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="px-3 pt-3 pb-1.5">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0">
            <CardTitle className="font-mono text-sm font-semibold truncate leading-tight">
              {animal.type === "MOTHER" && onDetail ? (
                <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={onDetail}>
                  {animal.earTag}
                </button>
              ) : animal.earTag}
            </CardTitle>
            <div className="mt-1 flex flex-wrap gap-1">
              <Badge variant={TYPE_VARIANT[animal.type]} className="text-[10px] px-1.5 py-0">
                {ANIMAL_TYPE_LABELS[animal.type]}
              </Badge>
              <Badge variant={STATUS_VARIANT[animal.status]} className="text-[10px] px-1.5 py-0">
                {ANIMAL_STATUS_LABELS[animal.status]}
              </Badge>
            </div>
          </div>
          <div className="flex shrink-0 -mt-0.5 -mr-0.5 flex-wrap justify-end gap-0">
            {animal.type === "MOTHER" && (
              <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={onQr}>
                <QrCode className="size-3 text-violet-600" />
              </Button>
            )}
            {isAdmin && (
              <>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={onEdit}>
                  <Pencil className="size-3" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={onMove}>
                  <ArrowRightLeft className="size-3" />
                </Button>
                {animal.status === "ALIVE" && (
                  <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={onStatus}>
                    <Ban className="size-3 text-amber-600" />
                  </Button>
                )}
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive" onClick={onDelete}>
                  <Trash2 className="size-3" />
                </Button>
              </>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 flex flex-col gap-1.5 text-xs">
        <div className="flex justify-between text-muted-foreground">
          <span>Jaula</span>
          <span className="font-mono">{animal.pen?.code ?? "—"}</span>
        </div>
        {animal.weight != null && (
          <div className="flex justify-between text-muted-foreground">
            <span>Peso</span>
            <span>{animal.weight} kg</span>
          </div>
        )}
        {animal.breed && (
          <div className="flex justify-between text-muted-foreground">
            <span>Raza</span>
            <span className="truncate max-w-[80px] text-right">{animal.breed}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5 border-t">
          <span>{formatDate(animal.createdAt)}</span>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function AnimalsPage() {
  const router = useRouter();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const isAdmin = !!me && (me.platformLevel === "superadmin" || (!!farmId && me.memberships.some((m) => m.farmId === farmId && m.role === "FARM_ADMIN")));

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<AnimalType[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<AnimalStatus[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  const [editTarget, setEditTarget] = useState<AnimalRow | null>(null);
  const [moveTarget, setMoveTarget] = useState<AnimalRow | null>(null);
  const [statusTarget, setStatusTarget] = useState<AnimalRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnimalRow | null>(null);
  const [qrTarget, setQrTarget] = useState<AnimalRow | null>(null);
  const [motherTarget, setMotherTarget] = useState<AnimalRow | null>(null);
  const [historyOpenId, setHistoryOpenId] = useState<string | null>(null);
  const [weightOpenId, setWeightOpenId] = useState<string | null>(null);

  const { data: animals = [], isLoading: animalsLoading } = useQuery<AnimalRow[]>({
    enabled: !!farmId,
    queryKey: ["animals", farmId],
    queryFn: () => listAnimals(farmId!),
  });

  const filtered = useMemo(() => {
    let rows = animals;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((a) => a.earTag.toLowerCase().includes(q) || (a.breed ?? "").toLowerCase().includes(q) || (a.pen?.code ?? "").toLowerCase().includes(q));
    }
    if (filterTypes.length > 0) rows = rows.filter((a) => filterTypes.includes(a.type));
    if (filterStatuses.length > 0) rows = rows.filter((a) => filterStatuses.includes(a.status));
    return rows;
  }, [animals, search, filterTypes, filterStatuses]);

  const columns = useMemo<ColumnDef<AnimalRow>[]>(() => [
    {
      accessorKey: "earTag",
      header: ({ column }) => <SortableHeader column={column} title="Nº oreja" />,
      cell: ({ row }) => {
        const a = row.original;
        if (a.type === "MOTHER") {
          return (
            <button
              type="button"
              className="font-mono text-sm font-medium text-primary underline-offset-4 hover:underline cursor-pointer"
              onClick={() => setMotherTarget(a)}
            >
              {a.earTag}
            </button>
          );
        }
        return <span className="font-mono text-sm font-medium">{a.earTag}</span>;
      },
    },
    {
      accessorKey: "type",
      header: ({ column }) => <SortableHeader column={column} title="Tipo" />,
      cell: ({ row }) => <Badge variant={TYPE_VARIANT[row.original.type]}>{ANIMAL_TYPE_LABELS[row.original.type]}</Badge>,
    },
    {
      accessorKey: "status",
      header: ({ column }) => <SortableHeader column={column} title="Estado" />,
      cell: ({ row }) => <Badge variant={STATUS_VARIANT[row.original.status]}>{ANIMAL_STATUS_LABELS[row.original.status]}</Badge>,
    },
    {
      id: "pen", header: "Jaula", enableSorting: false,
      cell: ({ row }) => <span className="font-mono text-xs text-muted-foreground">{row.original.pen?.code ?? "—"}</span>,
    },
    {
      accessorKey: "weight",
      header: ({ column }) => <SortableHeader column={column} title="Peso" />,
      cell: ({ row }) => row.original.weight != null ? <span>{row.original.weight} kg</span> : <span className="text-muted-foreground">—</span>,
    },
    {
      accessorKey: "breed",
      header: ({ column }) => <SortableHeader column={column} title="Raza" />,
      cell: ({ row }) => row.original.breed ?? <span className="text-muted-foreground">—</span>,
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <SortableHeader column={column} title="Registrado" />,
      cell: ({ row }) => <span className="text-muted-foreground text-sm whitespace-nowrap">{formatDate(row.original.createdAt)}</span>,
    },
    {
      id: "actions", header: "", enableSorting: false,
      cell: ({ row }) => {
        const a = row.original;
        return (
          <div className="flex items-center justify-end gap-0.5">
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Historial de ubicaciones" onClick={() => setHistoryOpenId((p) => p === a.id ? null : a.id)}><Clock className="size-3.5" /></Button>
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Historial de pesos" onClick={() => setWeightOpenId((p) => p === a.id ? null : a.id)}><Scale className="size-3.5 text-emerald-600" /></Button>
            {a.type === "MOTHER" && <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="QR de trazabilidad" onClick={() => setQrTarget(a)}><QrCode className="size-3.5 text-violet-600" /></Button>}
            {isAdmin && (
              <>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Editar" onClick={() => setEditTarget(a)}><Pencil className="size-3.5" /></Button>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Mover a jaula" onClick={() => setMoveTarget(a)}><ArrowRightLeft className="size-3.5" /></Button>
                {a.status === "ALIVE" && <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Cambiar estado" onClick={() => setStatusTarget(a)}><Ban className="size-3.5 text-amber-600" /></Button>}
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Eliminar" onClick={() => setDeleteTarget(a)}><Trash2 className="size-3.5 text-destructive" /></Button>
              </>
            )}
          </div>
        );
      },
    },
  ], [isAdmin]);

  const table = useReactTable({
    data: filtered, columns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); setHistoryOpenId(null); setWeightOpenId(null); },
    onPaginationChange: (p) => { setPagination(p); setHistoryOpenId(null); setWeightOpenId(null); },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const activeFilterCount = filterTypes.length + filterStatuses.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0;
  function clearAll() { setSearch(""); setFilterTypes([]); setFilterStatuses([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  if (meLoading) return null;
  if (!me) { router.push("/login"); return null; }
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  const sortedRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Animales</h1>
          <p className="text-sm text-muted-foreground">{animals.length} registros totales</p>
        </div>
        {isAdmin && <CreateAnimalDialog farmId={farmId} onCreated={() => {}} />}
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input placeholder="Buscar por oreja, raza, jaula…" value={search} onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="pl-8" />
          {search && <button type="button" onClick={() => { setSearch(""); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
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
      {animalsLoading ? (
        viewMode === "table" ? <TableSkeleton cols={columns.length} /> : <GridSkeleton />
      ) : sortedRows.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Sin animales"
          description="Registra el primer animal de tu granja para comenzar el seguimiento."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={isAdmin && <CreateAnimalDialog farmId={farmId} onCreated={() => {}} />}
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
                  {historyOpenId === row.original.id && (
                    <TableRow><TableCell colSpan={columns.length} className="bg-muted/40 px-4 pb-3 pt-0">
                      <p className="mb-2 text-xs font-medium text-muted-foreground">Historial de ubicaciones</p>
                      <AnimalLocationHistory farmId={farmId} animalId={row.original.id} />
                    </TableCell></TableRow>
                  )}
                  {weightOpenId === row.original.id && (
                    <TableRow><TableCell colSpan={columns.length} className="bg-muted/40 px-4 pb-3 pt-0">
                      <p className="mb-2 text-xs font-medium text-muted-foreground">Historial de pesos</p>
                      <AnimalWeightHistory farmId={farmId} animalId={row.original.id} isAdmin={isAdmin} />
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
            <AnimalCard
              key={row.original.id}
              animal={row.original}
              isAdmin={isAdmin}
              onEdit={() => setEditTarget(row.original)}
              onMove={() => setMoveTarget(row.original)}
              onStatus={() => setStatusTarget(row.original)}
              onDelete={() => setDeleteTarget(row.original)}
              onQr={() => setQrTarget(row.original)}
              onDetail={row.original.type === "MOTHER" ? () => setMotherTarget(row.original) : undefined}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!animalsLoading && filtered.length > 0 && (
        <PaginationControls
          pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
          pageCount={table.getPageCount()} filteredCount={filtered.length}
          onPageChange={(p) => { setPagination((prev) => ({ ...prev, pageIndex: p })); setHistoryOpenId(null); setWeightOpenId(null); }}
          onPageSizeChange={(s) => { setPagination({ pageIndex: 0, pageSize: s }); setHistoryOpenId(null); setWeightOpenId(null); }}
        />
      )}

      {/* Filter drawer */}
      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Tipo</Label>
              <div className="space-y-1">
                {ANIMAL_TYPES.map((type) => (
                  <div key={type} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`at-${type}`} checked={filterTypes.includes(type)} onCheckedChange={() => { setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`at-${type}`} className="cursor-pointer"><Badge variant={TYPE_VARIANT[type]}>{ANIMAL_TYPE_LABELS[type]}</Badge></Label>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <Label className="text-sm font-medium">Estado</Label>
              <div className="space-y-1">
                {ANIMAL_STATUSES.map((status) => (
                  <div key={status} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`as-${status}`} checked={filterStatuses.includes(status)} onCheckedChange={() => { setFilterStatuses((p) => p.includes(status) ? p.filter((s) => s !== status) : [...p, status]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`as-${status}`} className="cursor-pointer"><Badge variant={STATUS_VARIANT[status]}>{ANIMAL_STATUS_LABELS[status]}</Badge></Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => { setFilterTypes([]); setFilterStatuses([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="w-full">Limpiar filtros</Button>
            <DrawerClose asChild><Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button></DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Dialogs */}
      {motherTarget && <MotherDetailDialog animal={motherTarget} farmId={farmId} onClose={() => setMotherTarget(null)} />}
      {qrTarget && <AnimalQrDialog animal={qrTarget} onClose={() => setQrTarget(null)} />}
      {editTarget && <EditAnimalDialog animal={editTarget} farmId={farmId} onClose={() => setEditTarget(null)} />}
      {moveTarget && <MoveToPenDialog animal={moveTarget} farmId={farmId} onClose={() => setMoveTarget(null)} historyOpen={historyOpenId === moveTarget.id} />}
      {statusTarget && <StatusDialog animal={statusTarget} farmId={farmId} onClose={() => setStatusTarget(null)} />}
      {deleteTarget && <DeleteDialog animal={deleteTarget} farmId={farmId} onClose={() => setDeleteTarget(null)} />}
    </div>
  );
}
