"use client";

import { fold } from "@/lib/search";
import { LoginRedirect } from "@/components/login-redirect";
import { ClearFiltersButton, FilterButton, FilterDrawer, FilterGroup, PageHeader, RowActions, SearchField, Toolbar } from "@/components/ds";
import { useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Building2, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { deleteBarn, listBarns, listEnvironments } from "@/features/infrastructure/lib/api";
import { type BarnSummary, type EnvironmentType, ENV_TYPE_LABELS } from "@/features/infrastructure/types";
import { useInfraData } from "@/features/infrastructure/hooks/use-infra-data";
import { BarnDialog, ConfirmDelete } from "@/features/infrastructure/components/shared";
import { useEnvTypes } from "@/features/compliance/lib/use-env-types";

const TYPE_VARIANT: Record<EnvironmentType, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  MATERNITY: "success", NURSERY: "default", REARING: "secondary", GROWING: "secondary",
  FINISHING: "secondary", REPRODUCTION: "default", QUARANTINE: "destructive", OTHER: "outline",
};

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

export function BarnsView() {
  const envTypes = useEnvTypes();
  const { farmId, canCreate, loadingMe, me, router, qc } = useInfraData();

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<EnvironmentType[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState<BarnSummary | null>(null);
  const [editing, setEditing] = useState<BarnSummary | null>(null);

  const { data: environments = [] } = useQuery({
    enabled: !!farmId,
    queryKey: ["environments", farmId],
    queryFn: () => listEnvironments(farmId!),
  });

  const { data: barns = [], isLoading, refetch } = useQuery({
    enabled: !!farmId,
    queryKey: ["barns", farmId],
    queryFn: () => listBarns(farmId!),
  });

  const delBarn = useMutation({
    mutationFn: (id: string) => deleteBarn(farmId!, id),
    onSuccess: async () => {
      toast.success("Galpón eliminado");
      setConfirmDel(null);
      await refetch();
      await qc.invalidateQueries({ queryKey: ["environments", farmId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    let rows = barns;
    if (search.trim()) {
      const q = fold(search.trim());
      rows = rows.filter((b) =>
        fold(b.code).includes(q) ||
        fold(b.name ?? "").includes(q) ||
        fold(b.environment.code).includes(q) ||
        fold(b.environment.name ?? "").includes(q) ||
        fold(b.notes ?? "").includes(q)
      );
    }
    if (filterTypes.length > 0) rows = rows.filter((b) => filterTypes.includes(b.environment.type));
    return rows;
  }, [barns, search, filterTypes]);

  const columns = useMemo<ColumnDef<BarnSummary>[]>(() => [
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
      id: "environment",
      accessorFn: (r) => r.environment.code,
      header: ({ column }) => <SortableHeader column={column} title="Ambiente" />,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm">{row.original.environment.code}</span>
          {row.original.environment.name && <span className="text-muted-foreground text-sm">{row.original.environment.name}</span>}
          <Badge variant={TYPE_VARIANT[row.original.environment.type]} className="text-[10px]">
            {ENV_TYPE_LABELS[row.original.environment.type]}
          </Badge>
        </div>
      ),
    },
    {
      id: "dims",
      accessorFn: (r) => r.rows * r.cols,
      header: ({ column }) => <SortableHeader column={column} title="Jaulas" />,
      cell: ({ row }) => (
        <span className="text-sm">
          {row.original.rows} × {row.original.cols}{" "}
          <span className="text-muted-foreground">({row.original._count.pens})</span>
        </span>
      ),
    },
    {
      accessorKey: "notes",
      header: "Notas",
      enableSorting: false,
      cell: ({ row }) => row.original.notes
        ? <span className="max-w-[180px] truncate text-muted-foreground text-sm block">{row.original.notes}</span>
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
            { label: "Ver mapa", icon: <Eye />, primary: true, href: `/configuracion/infraestructura/jaulas?barnId=${row.original.id}` },
            { label: "Editar", icon: <Pencil />, primary: true, permission: "infrastructure.setup.edit", onSelect: () => setEditing(row.original) },
            { label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "infrastructure.setup.delete", onSelect: () => setConfirmDel(row.original) },
          ]}
        />
      ),
    },
  ], []);

  const table = useReactTable({
    data: filtered, columns,
    state: { sorting, pagination },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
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
      <PageHeader
        title="Galpones"
        description={<>{barns.length} galpón{barns.length !== 1 ? "es" : ""}</>}
        actions={<>{canCreate && environments.length > 0 && (
          <BarnDialog farmId={farmId} environments={environments} onDone={() => refetch()}>
            <Button type="button" size="sm"><Plus className="mr-1.5 size-4" /> Nuevo galpón</Button>
          </BarnDialog>
        )}</>}
      />

      {environments.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Primero crea un <Link href="/configuracion/infraestructura/ambientes" className="underline">ambiente</Link> para poder agregar galpones.
        </p>
      )}

      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); resetPage(); }} placeholder="Buscar galpones…" />
        <FilterButton count={activeFilterCount} onClick={() => setDrawerOpen(true)} />
        {hasFilters && <ClearFiltersButton onClick={clearAll} />}
      </Toolbar>

      {isLoading ? (
        <TableSkeleton cols={columns.length} />
      ) : table.getRowModel().rows.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Sin galpones"
          description="Crea el primer galpón para empezar a gestionar las jaulas de tu granja."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={canCreate && environments.length > 0 && (
            <BarnDialog farmId={farmId} environments={environments} onDone={() => refetch()}>
              <Button size="sm"><Plus className="mr-1.5 size-4" /> Nuevo galpón</Button>
            </BarnDialog>
          )}
        />
      ) : (
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>{hg.headers.map((h) => <TableHead key={h.id}>{h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}</TableHead>)}</TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {!isLoading && filtered.length > 0 && (
        <PaginationControls
          pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
          pageCount={table.getPageCount()} filteredCount={filtered.length}
          onPageChange={(p) => setPagination((prev) => ({ ...prev, pageIndex: p }))}
          onPageSizeChange={(s) => setPagination({ pageIndex: 0, pageSize: s })}
        />
      )}

      <FilterDrawer open={drawerOpen} onOpenChange={setDrawerOpen} onClear={() => { setFilterTypes([]); resetPage(); }}>
        <FilterGroup title="Tipo de ambiente" options={envTypes} selected={filterTypes} onChange={(v) => { setFilterTypes(v); resetPage(); }} renderLabel={(type) => <Badge variant={TYPE_VARIANT[type]}>{ENV_TYPE_LABELS[type]}</Badge>} />
      </FilterDrawer>

      {editing && (
        <BarnDialog open onOpenChange={(v) => { if (!v) setEditing(null); }}
          farmId={farmId} environments={environments} initial={editing} onDone={() => refetch()} />
      )}
      {confirmDel && (
        <ConfirmDelete open title="Eliminar galpón"
          description={`¿Eliminar "${confirmDel.code}"? Se eliminarán todas sus jaulas. Esta acción no se puede deshacer.`}
          onConfirm={() => delBarn.mutate(confirmDel.id)} isPending={delBarn.isPending} onClose={() => setConfirmDel(null)} />
      )}
    </div>
  );
}
