"use client";

import { fold } from "@/lib/search";
import { LoginRedirect } from "@/components/login-redirect";
import {
  ClearFiltersButton, FilterButton, FilterDrawer, FilterGroup, PageHeader, RowActions, SearchField, Toolbar, type ViewMode, ViewToggle,
} from "@/components/ds";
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
import { Layers, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
  env, onEdit, onDelete,
}: {
  env: EnvironmentSummary;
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
          <RowActions
            className="-mr-1.5 -mt-1.5"
            actions={[
              { label: "Editar", icon: <Pencil />, primary: true, permission: "infrastructure.setup.edit", onSelect: onEdit },
              { label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "infrastructure.setup.delete", onSelect: onDelete },
            ]}
          />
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
  onEdit: (env: EnvironmentSummary) => void,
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
      cell: ({ row }) => (
        <RowActions
          actions={[
            { label: "Editar", icon: <Pencil />, primary: true, permission: "infrastructure.setup.edit", onSelect: () => onEdit(row.original) },
            { label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "infrastructure.setup.delete", onSelect: () => onDelete(row.original) },
          ]}
        />
      ),
    },
  ];
}

// ── Main View ─────────────────────────────────────────────────────────────────

export function EnvironmentsView() {
  const envTypes = useEnvTypes();
  const { farmId, canCreate, loadingMe, me, router, qc } = useInfraData();

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<EnvironmentType[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [confirmDel, setConfirmDel] = useState<EnvironmentSummary | null>(null);
  const [editing, setEditing] = useState<EnvironmentSummary | null>(null);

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
      const q = fold(search.trim());
      rows = rows.filter((e) =>
        fold(e.name ?? "").includes(q) ||
        fold(ENV_TYPE_LABELS[e.type]).includes(q) ||
        fold(e.notes ?? "").includes(q)
      );
    }
    if (filterTypes.length > 0) rows = rows.filter((e) => filterTypes.includes(e.type));
    return rows;
  }, [environments, search, filterTypes]);

  const columns = useMemo(
    () => buildColumns(setEditing, setConfirmDel),
    []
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

  const resetPage = () => setPagination((p) => ({ ...p, pageIndex: 0 }));
  function clearAll() { setSearch(""); setFilterTypes([]); resetPage(); }

  if (loadingMe) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="text-muted-foreground text-sm">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Ambientes"
        description={<>{environments.length} ambiente{environments.length !== 1 ? "s" : ""}</>}
        actions={<>{canCreate && (
          <EnvDialog farmId={farmId} onDone={() => refetch()}>
            <Button type="button" size="sm">
              <Plus className="mr-1.5 size-4" /> Nuevo ambiente
            </Button>
          </EnvDialog>
        )}</>}
      />

      {/* Toolbar */}
      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar ambientes…" />
        <FilterButton count={activeFilterCount} onClick={() => setDrawerOpen(true)} />
        {hasFilters && <ClearFiltersButton onClick={clearAll} />}
        <div className="flex-1" />
        <ViewToggle value={viewMode} onChange={setViewMode} />
      </Toolbar>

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
          action={canCreate && (
            <EnvDialog farmId={farmId} onDone={() => refetch()}>
              <Button size="sm"><Plus className="mr-1.5 size-4" /> Nuevo ambiente</Button>
            </EnvDialog>
          )}
        />
      ) : viewMode === "table" ? (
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
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {table.getRowModel().rows.map((row) => (
            <EnvCard
              key={row.original.id}
              env={row.original}
              onEdit={() => setEditing(row.original)}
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
      <FilterDrawer open={drawerOpen} onOpenChange={setDrawerOpen} onClear={() => { setFilterTypes([]); resetPage(); }}>
        <FilterGroup title="Tipo de ambiente" options={envTypes} selected={filterTypes} onChange={(v) => { setFilterTypes(v); resetPage(); }} renderLabel={(type) => <Badge variant={TYPE_VARIANT[type]}>{ENV_TYPE_LABELS[type]}</Badge>} />
      </FilterDrawer>

      {/* Confirm delete */}
      {editing && (
        <EnvDialog open onOpenChange={(v) => { if (!v) setEditing(null); }} farmId={farmId} initial={editing} onDone={() => refetch()} />
      )}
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
