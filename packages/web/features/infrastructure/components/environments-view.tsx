"use client";

import { LoginRedirect } from "@/components/login-redirect";
import { PageHeader } from "@/components/ds";
import { useState, useMemo } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type SortingState,
  type PaginationState,
  type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  LayoutGrid,
  Layers,
  List,
  Loader2,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { SortableHeader } from "@/components/ui/sortable-header";
import {
  EmptyState, PaginationControls, TableSkeleton,
} from "@/components/ui/data-table-helpers";

import { deleteEnvironment, listEnvironments } from "@/features/infrastructure/lib/api";
import {
  type EnvironmentSummary,
  type EnvironmentType,
  ENV_TYPE_LABELS,
} from "@/features/infrastructure/types";
import { useInfraData } from "@/features/infrastructure/hooks/use-infra-data";
import { ConfirmDelete, EnvDialog } from "@/features/infrastructure/components/shared";
import { useEnvTypes } from "@/features/compliance/lib/use-env-types";

// ── Helpers ───────────────────────────────────────────────────────────────────

const TYPE_VARIANT: Record<EnvironmentType, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  MATERNITY: "success",
  NURSERY: "default",
  REARING: "secondary",
  GROWING: "secondary",
  FINISHING: "secondary",
  REPRODUCTION: "default",
  QUARANTINE: "destructive",
  OTHER: "outline",
};

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

type ViewMode = "table" | "grid";

const PAGE_SIZES = [5, 10, 20, 50];

// ── Skeleton ──────────────────────────────────────────────────────────────────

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
            <Skeleton className="h-3 w-full" />
            <div className="flex gap-1">
              <Skeleton className="h-4 w-14 rounded" />
              <Skeleton className="h-4 w-14 rounded" />
            </div>
            <Skeleton className="h-px w-full mt-0.5" />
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


// ── Grid card ─────────────────────────────────────────────────────────────────

function EnvCard({
  env, farmId, isAdmin, onEdit, onDelete,
}: {
  env: EnvironmentSummary;
  farmId: string;
  isAdmin: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="px-3 pt-3 pb-1.5">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0">
            <CardTitle className="text-sm font-semibold truncate leading-tight font-mono">{env.code}</CardTitle>
            {env.name && (
              <span className="text-[11px] text-muted-foreground truncate block">{env.name}</span>
            )}
            <CardDescription className="mt-1">
              <Badge variant={TYPE_VARIANT[env.type]} className="text-[10px] px-1.5 py-0">
                {ENV_TYPE_LABELS[env.type]}
              </Badge>
            </CardDescription>
          </div>
          {isAdmin && (
            <div className="flex shrink-0 -mt-0.5 -mr-0.5">
              <EnvDialog farmId={farmId} initial={env} onDone={onEdit}>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6">
                  <Pencil className="size-3" />
                </Button>
              </EnvDialog>
              <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive" onClick={onDelete}>
                <Trash2 className="size-3" />
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 flex flex-col gap-2">
        {env.notes && (
          <p className="text-muted-foreground text-xs line-clamp-1">{env.notes}</p>
        )}
        {env.barns.length === 0 ? (
          <span className="text-xs text-muted-foreground">Sin galpones</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {env.barns.slice(0, 3).map((b) => (
              <Link key={b.id} href={`/configuracion/infraestructura/jaulas?barnId=${b.id}`}
                className="rounded border bg-muted px-1.5 py-0.5 text-[11px] hover:bg-accent leading-none">
                {b.name ?? b.code}
              </Link>
            ))}
            {env.barns.length > 3 && (
              <span className="text-[11px] text-muted-foreground self-center">+{env.barns.length - 3}</span>
            )}
          </div>
        )}
        <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5 border-t">
          <span>{env.barns.length} galpón{env.barns.length !== 1 ? "es" : ""}</span>
          <span>{formatDate(env.createdAt)}</span>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Columns ───────────────────────────────────────────────────────────────────

function buildColumns(
  farmId: string,
  isAdmin: boolean,
  onEdit: () => void,
  onDelete: (env: EnvironmentSummary) => void,
): ColumnDef<EnvironmentSummary>[] {
  return [
    {
      accessorKey: "code",
      header: ({ column }) => <SortableHeader column={column} title="Código" />,
      cell: ({ row }) => <span className="font-mono font-medium text-sm">{row.original.code}</span>,
    },
    {
      accessorKey: "name",
      header: "Nombre",
      enableSorting: false,
      cell: ({ row }) => row.original.name
        ? <span>{row.original.name}</span>
        : <span className="text-muted-foreground">—</span>,
    },
    {
      accessorKey: "type",
      header: ({ column }) => <SortableHeader column={column} title="Tipo" />,
      cell: ({ row }) => <Badge variant={TYPE_VARIANT[row.original.type]}>{ENV_TYPE_LABELS[row.original.type]}</Badge>,
    },
    {
      id: "barns",
      accessorFn: (row) => row.barns.length,
      header: ({ column }) => <SortableHeader column={column} title="Galpones" />,
      cell: ({ row }) => {
        const barns = row.original.barns;
        if (barns.length === 0) return <span className="text-muted-foreground">—</span>;
        return (
          <div className="flex flex-wrap gap-1">
            {barns.slice(0, 3).map((b) => (
              <Link key={b.id} href={`/configuracion/infraestructura/jaulas?barnId=${b.id}`}
                className="rounded border bg-muted px-1.5 py-0.5 text-xs hover:bg-accent">
                {b.name ?? b.code}
              </Link>
            ))}
            {barns.length > 3 && <span className="text-xs text-muted-foreground">+{barns.length - 3}</span>}
          </div>
        );
      },
    },
    {
      accessorKey: "notes",
      header: "Notas",
      enableSorting: false,
      cell: ({ row }) => row.original.notes
        ? <span className="max-w-[200px] truncate text-muted-foreground text-sm block">{row.original.notes}</span>
        : <span className="text-muted-foreground">—</span>,
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <SortableHeader column={column} title="Creado" />,
      cell: ({ row }) => <span className="text-muted-foreground text-sm whitespace-nowrap">{formatDate(row.original.createdAt)}</span>,
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      cell: ({ row }) => {
        if (!isAdmin) return null;
        return (
          <div className="flex justify-end gap-1">
            <EnvDialog farmId={farmId} initial={row.original} onDone={onEdit}>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8">
                <Pencil className="size-3.5" />
              </Button>
            </EnvDialog>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => onDelete(row.original)}>
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        );
      },
    },
  ];
}

// ── Main View ─────────────────────────────────────────────────────────────────

export function EnvironmentsView() {
  const envTypes = useEnvTypes();
  const { farmId, isAdmin, loadingMe, me, router, qc } = useInfraData();

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<EnvironmentType[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [confirmDel, setConfirmDel] = useState<EnvironmentSummary | null>(null);

  const { data: environments = [], isLoading, refetch } = useQuery({
    enabled: !!farmId,
    queryKey: ["environments", farmId],
    queryFn: () => listEnvironments(farmId!),
  });

  const delEnv = useMutation({
    mutationFn: (id: string) => deleteEnvironment(farmId!, id),
    onSuccess: async () => {
      toast.success("Ambiente eliminado");
      setConfirmDel(null);
      await refetch();
      await qc.invalidateQueries({ queryKey: ["barns", farmId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    let rows = environments;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((e) =>
        (e.name ?? "").toLowerCase().includes(q) ||
        ENV_TYPE_LABELS[e.type].toLowerCase().includes(q) ||
        (e.notes ?? "").toLowerCase().includes(q)
      );
    }
    if (filterTypes.length > 0) rows = rows.filter((e) => filterTypes.includes(e.type));
    return rows;
  }, [environments, search, filterTypes]);

  const columns = useMemo(
    () => buildColumns(farmId ?? "", isAdmin, () => refetch(), (env) => setConfirmDel(env)),
    [farmId, isAdmin, refetch]
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: false,
  });

  const activeFilterCount = filterTypes.length;
  const hasFilters = !!search.trim() || activeFilterCount > 0;

  function clearAll() { setSearch(""); setFilterTypes([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  if (loadingMe) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="text-muted-foreground text-sm">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Ambientes"
        description={<>{environments.length} ambiente{environments.length !== 1 ? "s" : ""}</>}
        actions={<>{isAdmin && (
          <EnvDialog farmId={farmId} onDone={() => refetch()}>
            <Button type="button" size="sm">
              <Plus className="mr-1.5 size-4" /> Nuevo ambiente
            </Button>
          </EnvDialog>
        )}</>}
      />

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Buscar ambientes…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }}
            className="pl-8"
          />
          {search && (
            <button type="button" onClick={() => { setSearch(""); setPagination((p) => ({ ...p, pageIndex: 0 })); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(true)} className="shrink-0">
          <SlidersHorizontal className="mr-1.5 size-4" />
          Filtros
          {activeFilterCount > 0 && (
            <span className="ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
              {activeFilterCount}
            </span>
          )}
        </Button>

        {hasFilters && (
          <Button type="button" variant="ghost" size="sm" onClick={clearAll} className="text-muted-foreground shrink-0">
            <X className="mr-1 size-3.5" /> Limpiar
          </Button>
        )}

        <div className="flex-1" />

        {/* View toggle */}
        <div className="flex items-center rounded-md border p-0.5 gap-0.5">
          <Button type="button" variant={viewMode === "table" ? "secondary" : "ghost"} size="icon" className="h-7 w-7"
            onClick={() => setViewMode("table")} title="Vista tabla">
            <List className="size-4" />
          </Button>
          <Button type="button" variant={viewMode === "grid" ? "secondary" : "ghost"} size="icon" className="h-7 w-7"
            onClick={() => setViewMode("grid")} title="Vista grilla">
            <LayoutGrid className="size-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        viewMode === "table" ? <TableSkeleton cols={columns.length} /> : <GridSkeleton />
      ) : table.getRowModel().rows.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Sin ambientes"
          description="Crea el primer ambiente para organizar la infraestructura de tu granja."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={isAdmin && (
            <EnvDialog farmId={farmId} onDone={() => refetch()}>
              <Button size="sm"><Plus className="mr-1.5 size-4" /> Nuevo ambiente</Button>
            </EnvDialog>
          )}
        />
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>
                  {hg.headers.map((h) => (
                    <TableHead key={h.id}>
                      {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {table.getRowModel().rows.map((row) => (
            <EnvCard
              key={row.original.id}
              env={row.original}
              farmId={farmId}
              isAdmin={isAdmin}
              onEdit={() => refetch()}
              onDelete={() => setConfirmDel(row.original)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && filtered.length > 0 && (
        <PaginationControls
          pageIndex={pagination.pageIndex}
          pageSize={pagination.pageSize}
          pageCount={table.getPageCount()}
          filteredCount={filtered.length}
          onPageChange={(p) => setPagination((prev) => ({ ...prev, pageIndex: p }))}
          onPageSizeChange={(s) => setPagination({ pageIndex: 0, pageSize: s })}
        />
      )}

      {/* Filter drawer */}
      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3">
            <DrawerTitle>Filtros</DrawerTitle>
          </DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Tipo de ambiente</Label>
              <div className="space-y-1">
                {envTypes.map((type) => (
                  <div key={type}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => {
                      setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]);
                      setPagination((p) => ({ ...p, pageIndex: 0 }));
                    }}>
                    <Checkbox id={`filter-type-${type}`} checked={filterTypes.includes(type)}
                      onCheckedChange={() => {
                        setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]);
                        setPagination((p) => ({ ...p, pageIndex: 0 }));
                      }} />
                    <Label htmlFor={`filter-type-${type}`} className="cursor-pointer flex items-center gap-2">
                      <Badge variant={TYPE_VARIANT[type]} className="pointer-events-none">
                        {ENV_TYPE_LABELS[type]}
                      </Badge>
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => { setFilterTypes([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="w-full">
              Limpiar filtros
            </Button>
            <DrawerClose asChild>
              <Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Confirm delete */}
      {confirmDel && (
        <ConfirmDelete
          open
          title="Eliminar ambiente"
          description={`¿Eliminar "${confirmDel.name}"? Se eliminarán todos sus galpones y jaulas. Esta acción no se puede deshacer.`}
          onConfirm={() => delEnv.mutate(confirmDel.id)}
          isPending={delEnv.isPending}
          onClose={() => setConfirmDel(null)}
        />
      )}
    </div>
  );
}
