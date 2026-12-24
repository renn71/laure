"use client";

import { useAccess } from "@/features/access/hooks/use-access";
import { LoginRedirect } from "@/components/login-redirect";
import { canMe } from "@/features/access/lib/can";
import { Fragment, useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Ban, Clock, Eye, Heart, Pencil, QrCode, Scale, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  ClearFiltersButton, ConfirmDialog, FilterButton, FilterDrawer, FilterGroup, MobileList,
  Page, PageHeader, RowActions, SearchField, StatusBadge, Toolbar, ViewToggle,
  type RowAction, type Tone, type ViewMode,
} from "@/components/ds";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { fetchMe } from "@/features/auth/lib/fetch-me";
import { deleteAnimal, listAnimals, sellAnimal, transitionStatus, MORTALITY_CAUSE_LABELS, type MortalityCause } from "../lib/api";
import { Input } from "@/components/ui/input";
import { ANIMAL_STATUS_LABELS, ANIMAL_TYPE_LABELS, ANIMAL_TYPES, ANIMAL_STATUSES, animalView } from "../types";
import type { AnimalRow, AnimalStatus, AnimalType } from "../types";
import { AnimalLocationHistory } from "./animal-location-history";
import { AnimalQrDialog } from "./animal-qr-dialog";
import { AnimalWeightHistory } from "./animal-weight-history";
import { CreateAnimalDialog } from "./create-animal-dialog";
import { ImportAnimalsDialog } from "./import-animals-dialog";
import { EditAnimalDialog } from "./edit-animal-dialog";
import { MotherDetailDialog } from "./mother-detail-dialog";
import { MoveToPenDialog } from "./move-to-pen-dialog";

// ── Variants ──────────────────────────────────────────────────────────────────

const STATUS_TONE: Record<AnimalStatus, Tone> = {
  ALIVE: "success",
  DEAD: "danger",
  SOLD: "info",
  DISCARDED: "neutral",
};

function StatusLabel({ status }: { status: AnimalStatus }) {
  return <StatusBadge tone={STATUS_TONE[status]}>{ANIMAL_STATUS_LABELS[status]}</StatusBadge>;
}

function colClass(def: ColumnDef<AnimalRow>) {
  return (def.meta as { className?: string } | undefined)?.className;
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

// ── Dialogs ───────────────────────────────────────────────────────────────────

function StatusDialog({ animal, farmId, onClose }: { animal: AnimalRow; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const canSell = useAccess().can("sales.quick.create") && (animal.type === "MOTHER" || animal.type === "BOAR");
  const [target, setTarget] = useState<"DEAD" | "SOLD" | "DISCARDED">(canSell ? "SOLD" : "DEAD");
  const TARGETS: Array<"DEAD" | "SOLD" | "DISCARDED"> = canSell ? ["DEAD", "SOLD", "DISCARDED"] : ["DEAD", "DISCARDED"];
  const [cause, setCause] = useState<MortalityCause>("UNKNOWN");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [weight, setWeight] = useState("");
  const [paid, setPaid] = useState(true);
  const amountOk = target !== "SOLD" || Number(amount) > 0;
  const save = useMutation({
    mutationFn: () => {
      // Mediodía local: la fecha elegida no cambia de día al pasar a UTC.
      const iso = new Date(`${date}T12:00:00`).toISOString();
      return target === "SOLD"
        ? sellAnimal(farmId, animal.id, {
            soldAt: iso,
            amountBob: Number(amount),
            ...(Number(weight) > 0 ? { weightKg: Number(weight) } : {}),
            paid,
          })
        : transitionStatus(farmId, animal.id, { status: target, exitDate: iso, ...(target === "DEAD" ? { cause } : {}) });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["animals", farmId] });
      await qc.invalidateQueries({ queryKey: ["barn", farmId] });
      toast.success(`Animal marcado como ${ANIMAL_STATUS_LABELS[target].toLowerCase()}`);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <ConfirmDialog
      title={`Cambiar estado de ${animal.earTag}`}
      description="Esta acción es irreversible. El animal dejará su jaula actual."
      pending={save.isPending}
      onConfirm={() => { if (amountOk) save.mutate(); else toast.error("Indica el monto de la venta"); }}
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label>Nuevo estado</Label>
          <Select value={target} onValueChange={(v) => setTarget(v as typeof target)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{TARGETS.map((s) => <SelectItem key={s} value={s}>{s === "SOLD" ? "Vendido (descarte)" : ANIMAL_STATUS_LABELS[s]}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exit-date">Fecha</Label>
          <Input id="exit-date" type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
        </div>
        {target === "DEAD" && (
          <div className="space-y-1.5">
            <Label>Causa</Label>
            <Select value={cause} onValueChange={(v) => setCause(v as MortalityCause)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(MORTALITY_CAUSE_LABELS) as MortalityCause[]).map((c) => (
                  <SelectItem key={c} value={c}>{MORTALITY_CAUSE_LABELS[c]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {target === "SOLD" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sell-amount">Monto (Bs) *</Label>
              <Input id="sell-amount" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sell-weight">Peso (kg)</Label>
              <Input id="sell-weight" type="number" min="0" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </div>
            <label className="col-span-full flex items-center gap-2 text-sm">
              <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-4 accent-primary" />
              Cobrado en el momento (entra a la caja general)
            </label>
          </div>
        )}
      </div>
    </ConfirmDialog>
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
    <ConfirmDialog
      title={`Eliminar ${animal.earTag}`}
      description="Se eliminará el registro y todo su historial. Esta acción no se puede deshacer."
      confirmLabel="Eliminar"
      pending={del.isPending}
      onConfirm={() => del.mutate()}
      onClose={onClose}
    />
  );
}

// ── Row actions ───────────────────────────────────────────────────────────────

type RowActionHandlers = {
  onHistory?: () => void;
  onWeights?: () => void;
  onDetail?: () => void;
  onQr: () => void;
  onEdit: () => void;
  onMove: () => void;
  onStatus: () => void;
  onDelete: () => void;
};

function AnimalActions({ animal, className, ...h }: RowActionHandlers & { animal: AnimalRow; className?: string }) {
  const { can } = useAccess();
  const may = (action: string) => can(`${animalView(animal.type)}.${action}`);
  const actions: RowAction[] = [
    { label: "Ver ficha", icon: <Eye />, primary: true, onSelect: () => h.onDetail?.(), hidden: !h.onDetail },
    { label: "Editar", icon: <Pencil />, primary: true, onSelect: h.onEdit, hidden: !may("edit") },
    { label: "Historial de ubicaciones", icon: <Clock />, onSelect: () => h.onHistory?.(), hidden: !h.onHistory },
    { label: "Historial de pesos", icon: <Scale />, onSelect: () => h.onWeights?.(), hidden: !h.onWeights },
    { label: "QR de trazabilidad", icon: <QrCode />, onSelect: h.onQr, hidden: animal.type !== "MOTHER" },
    { label: "Mover a jaula", icon: <ArrowRightLeft />, onSelect: h.onMove, hidden: !may("move") },
    { label: "Cambiar estado", icon: <Ban />, onSelect: h.onStatus, hidden: !may("discard") || animal.status !== "ALIVE" },
    { label: "Eliminar", icon: <Trash2 />, onSelect: h.onDelete, destructive: true, hidden: !may("delete") },
  ];
  return <RowActions actions={actions} className={className} />;
}

// ── Grid components ───────────────────────────────────────────────────────────

function GridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i} className="flex flex-col">
          <CardHeader className="px-3.5 pt-3.5 pb-1.5 space-y-1.5">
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
  animal, onDetail, ...handlers
}: RowActionHandlers & {
  animal: AnimalRow;
}) {
  return (
    <Card className="flex flex-col gap-3 p-3.5 transition-colors hover:border-foreground/15">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {onDetail ? (
            <button type="button" className="block max-w-full truncate text-sm leading-5 font-semibold tabular-nums hover:underline underline-offset-4" onClick={onDetail}>
              {animal.earTag}
            </button>
          ) : (
            <p className="truncate text-sm leading-5 font-semibold tabular-nums">{animal.earTag}</p>
          )}
          <p className="mt-0.5 text-xs text-muted-foreground">{ANIMAL_TYPE_LABELS[animal.type]}</p>
        </div>
        <AnimalActions animal={animal} className="-mr-1.5 -mt-1.5" onDetail={onDetail} {...handlers} />
      </div>
      <StatusLabel status={animal.status} />
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-t pt-3 text-xs">
        <dt className="text-muted-foreground">Jaula</dt>
        <dd className="text-right tabular-nums">{animal.pen?.code ?? "—"}</dd>
        <dt className="text-muted-foreground">Peso</dt>
        <dd className="text-right tabular-nums">{animal.weight != null ? `${animal.weight} kg` : "—"}</dd>
        <dt className="text-muted-foreground">Raza</dt>
        <dd className="truncate text-right">{animal.breed ?? "—"}</dd>
      </dl>
    </Card>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function AnimalsPage() {
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const canCreate = canMe(me, "animals.mothers.create") || canMe(me, "animals.boars.create");

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<AnimalType[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<AnimalStatus[]>([]);
  const [filterStage, setFilterStage] = useState<"GILT"[]>([]);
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

  const { isOn } = useAccess();

  const filtered = useMemo(() => {
    let rows = animals;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((a) => a.earTag.toLowerCase().includes(q) || (a.breed ?? "").toLowerCase().includes(q) || (a.pen?.code ?? "").toLowerCase().includes(q));
    }
    if (filterTypes.length > 0) rows = rows.filter((a) => filterTypes.includes(a.type));
    if (filterStatuses.length > 0) rows = rows.filter((a) => filterStatuses.includes(a.status));
    if (filterStage.length > 0) rows = rows.filter((a) => a.type === "MOTHER" && a._count?.reproductiveCycles === 0);
    return rows;
  }, [animals, search, filterTypes, filterStatuses, filterStage]);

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
              className="font-medium tabular-nums underline-offset-4 hover:underline cursor-pointer"
              onClick={() => setMotherTarget(a)}
            >
              {a.earTag}
              {a._count?.reproductiveCycles === 0 && <span className="ml-1.5 text-xs font-normal text-muted-foreground">primeriza</span>}
              {isOn("quarantine") && a.quarantineUntil && new Date(a.quarantineUntil) > new Date() && <span className="ml-1.5 text-xs font-normal text-amber-600">cuarentena</span>}
            </button>
          );
        }
        return <span className="font-medium tabular-nums">{a.earTag}</span>;
      },
    },
    {
      accessorKey: "type",
      header: ({ column }) => <SortableHeader column={column} title="Tipo" />,
      cell: ({ row }) => <span className="text-muted-foreground">{ANIMAL_TYPE_LABELS[row.original.type]}</span>,
    },
    {
      accessorKey: "status",
      header: ({ column }) => <SortableHeader column={column} title="Estado" />,
      cell: ({ row }) => <StatusLabel status={row.original.status} />,
    },
    {
      id: "pen", header: "Jaula", enableSorting: false,
      cell: ({ row }) => <span className="tabular-nums text-muted-foreground">{row.original.pen?.code ?? "—"}</span>,
    },
    {
      accessorKey: "weight",
      header: ({ column }) => <SortableHeader column={column} title="Peso" />,
      cell: ({ row }) => row.original.weight != null ? <span className="tabular-nums">{row.original.weight} kg</span> : <span className="text-muted-foreground">—</span>,
    },
    {
      accessorKey: "breed",
      meta: { className: "hidden lg:table-cell" },
      header: ({ column }) => <SortableHeader column={column} title="Raza" />,
      cell: ({ row }) => row.original.breed ?? <span className="text-muted-foreground">—</span>,
    },
    {
      accessorKey: "createdAt",
      meta: { className: "hidden lg:table-cell" },
      header: ({ column }) => <SortableHeader column={column} title="Registrado" />,
      cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{formatDate(row.original.createdAt)}</span>,
    },
    {
      id: "actions", header: "", enableSorting: false,
      meta: { className: "text-right" },
      cell: ({ row }) => {
        const a = row.original;
        return (
          <AnimalActions
            animal={a}
            onHistory={() => { setWeightOpenId(null); setHistoryOpenId((p) => p === a.id ? null : a.id); }}
            onWeights={() => { setHistoryOpenId(null); setWeightOpenId((p) => p === a.id ? null : a.id); }}
            onDetail={a.type === "MOTHER" ? () => setMotherTarget(a) : undefined} onQr={() => setQrTarget(a)}
            onEdit={() => setEditTarget(a)}
            onMove={() => setMoveTarget(a)}
            onStatus={() => setStatusTarget(a)}
            onDelete={() => setDeleteTarget(a)}
          />
        );
      },
    },
  ], []);

  const table = useReactTable({
    data: filtered, columns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); setHistoryOpenId(null); setWeightOpenId(null); },
    onPaginationChange: (p) => { setPagination(p); setHistoryOpenId(null); setWeightOpenId(null); },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const activeFilterCount = filterTypes.length + filterStatuses.length + filterStage.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0;
  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  function clearAll() { setSearch(""); setFilterTypes([]); setFilterStatuses([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  const sortedRows = table.getRowModel().rows;

  return (
    <Page>
      <PageHeader
        title="Animales"
        description="Registro y seguimiento del plantel de la granja"
        actions={
          canCreate && (
            <div className="flex gap-2">
              <ImportAnimalsDialog farmId={farmId} />
              <CreateAnimalDialog farmId={farmId} onCreated={() => {}} />
            </div>
          )
        }
      />

      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar por oreja, raza, jaula…" />
        <FilterButton count={activeFilterCount} onClick={() => setDrawerOpen(true)} />
        {hasFilters && <ClearFiltersButton onClick={clearAll} />}
        <div className="hidden flex-1 md:block" />
        <ViewToggle value={viewMode} onChange={setViewMode} />
      </Toolbar>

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
          action={canCreate && <CreateAnimalDialog farmId={farmId} onCreated={() => {}} />}
        />
      ) : viewMode === "table" ? (
        <>
        {/* Móvil: lista compacta */}
        <MobileList>
          {sortedRows.map((row) => {
            const a = row.original;
            return (
              <li key={row.id} className="flex items-center gap-3 py-3 pl-3.5 pr-1.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    {a.type === "MOTHER" ? (
                      <button type="button" className="text-sm font-semibold tabular-nums" onClick={() => setMotherTarget(a)}>{a.earTag}</button>
                    ) : (
                      <span className="text-sm font-semibold tabular-nums">{a.earTag}</span>
                    )}
                    <span className="truncate text-xs text-muted-foreground">{ANIMAL_TYPE_LABELS[a.type]}{a.breed ? ` · ${a.breed}` : ""}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    <StatusLabel status={a.status} />
                    <span className="tabular-nums">{a.pen?.code ?? "Sin jaula"}</span>
                    {a.weight != null && <span className="tabular-nums">{a.weight} kg</span>}
                  </div>
                </div>
                <AnimalActions
                  animal={a}
                  onDetail={a.type === "MOTHER" ? () => setMotherTarget(a) : undefined} onQr={() => setQrTarget(a)}
                  onEdit={() => setEditTarget(a)}
                  onMove={() => setMoveTarget(a)}
                  onStatus={() => setStatusTarget(a)}
                  onDelete={() => setDeleteTarget(a)}
                />
              </li>
            );
          })}
        </MobileList>

        <Table containerClassName="hidden md:block">
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="hover:bg-transparent">{hg.headers.map((h) => <TableHead key={h.id} className={colClass(h.column.columnDef)}>{h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}</TableHead>)}</TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {sortedRows.map((row) => (
              <Fragment key={row.id}>
                <TableRow>{row.getVisibleCells().map((cell) => <TableCell key={cell.id} className={colClass(cell.column.columnDef)}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>
                {historyOpenId === row.original.id && (
                  <TableRow className="hover:bg-transparent"><TableCell colSpan={columns.length} className="bg-muted/30 px-4 py-3">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Historial de ubicaciones</p>
                    <AnimalLocationHistory farmId={farmId} animalId={row.original.id} />
                  </TableCell></TableRow>
                )}
                {weightOpenId === row.original.id && (
                  <TableRow className="hover:bg-transparent"><TableCell colSpan={columns.length} className="bg-muted/30 px-4 py-3">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Historial de pesos</p>
                    <AnimalWeightHistory farmId={farmId} animalId={row.original.id} canWeigh={canMe(me, `${animalView(row.original.type)}.weigh`)} />
                  </TableCell></TableRow>
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sortedRows.map((row) => (
            <AnimalCard
              key={row.original.id}
              animal={row.original}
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

      <FilterDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onClear={() => { setFilterTypes([]); setFilterStatuses([]); setFilterStage([]); resetPage(); }}
      >
        <FilterGroup title="Tipo" options={ANIMAL_TYPES} selected={filterTypes} onChange={(v) => { setFilterTypes(v); resetPage(); }} renderLabel={(t) => ANIMAL_TYPE_LABELS[t]} />
        <FilterGroup title="Estado" options={ANIMAL_STATUSES} selected={filterStatuses} onChange={(v) => { setFilterStatuses(v); resetPage(); }} renderLabel={(st) => <StatusLabel status={st} />} />
        <FilterGroup title="Etapa" options={["GILT"]} selected={filterStage} onChange={(v) => { setFilterStage(v); resetPage(); }} renderLabel={() => "Primerizas (sin servicio)"} />
      </FilterDrawer>

      {/* Dialogs */}
      {motherTarget && <MotherDetailDialog animal={motherTarget} farmId={farmId} onClose={() => setMotherTarget(null)} />}
      {qrTarget && <AnimalQrDialog animal={qrTarget} onClose={() => setQrTarget(null)} />}
      {editTarget && <EditAnimalDialog animal={editTarget} farmId={farmId} onClose={() => setEditTarget(null)} />}
      {moveTarget && <MoveToPenDialog animal={moveTarget} farmId={farmId} onClose={() => setMoveTarget(null)} historyOpen={historyOpenId === moveTarget.id} />}
      {statusTarget && <StatusDialog animal={statusTarget} farmId={farmId} onClose={() => setStatusTarget(null)} />}
      {deleteTarget && <DeleteDialog animal={deleteTarget} farmId={farmId} onClose={() => setDeleteTarget(null)} />}
    </Page>
  );
}
