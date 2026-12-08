"use client";

import { LoginRedirect } from "@/components/login-redirect";
import { PageHeader } from "@/components/ds";
import { Fragment, useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Building2, Loader2, Pencil, Plus, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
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
  const { farmId, isAdmin, loadingMe, me, router, qc } = useInfraData();

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<EnvironmentType[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState<BarnSummary | null>(null);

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
      const q = search.toLowerCase();
      rows = rows.filter((b) =>
        b.code.toLowerCase().includes(q) ||
        (b.name ?? "").toLowerCase().includes(q) ||
        b.environment.code.toLowerCase().includes(q) ||
        (b.environment.name ?? "").toLowerCase().includes(q) ||
        (b.notes ?? "").toLowerCase().includes(q)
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
      cell: ({ row }) => {
        const barn = row.original;
        return (
          <div className="flex justify-end gap-1">
            <Link href={`/configuracion/infraestructura/jaulas?barnId=${barn.id}`}>
              <Button type="button" variant="ghost" size="sm" className="h-8 text-xs">Ver mapa</Button>
            </Link>
            {isAdmin && (
              <>
                <BarnDialog farmId={farmId!} environments={environments} initial={barn} onDone={() => refetch()}>
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8">
                    <Pencil className="size-3.5" />
                  </Button>
                </BarnDialog>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setConfirmDel(barn)}>
                  <Trash2 className="size-3.5" />
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ], [farmId, isAdmin, environments, refetch]);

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
  function clearAll() { setSearch(""); setFilterTypes([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  if (loadingMe) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="text-muted-foreground text-sm">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Galpones"
        description={<>{barns.length} galpón{barns.length !== 1 ? "es" : ""}</>}
        actions={<>{isAdmin && environments.length > 0 && (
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

      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input placeholder="Buscar galpones…" value={search} onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="pl-8" />
          {search && <button type="button" onClick={() => { setSearch(""); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setDrawerOpen(true)} className="shrink-0">
          <SlidersHorizontal className="mr-1.5 size-4" />Filtros
          {activeFilterCount > 0 && <span className="ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">{activeFilterCount}</span>}
        </Button>
        {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearAll} className="text-muted-foreground shrink-0"><X className="mr-1 size-3.5" /> Limpiar</Button>}
      </div>

      {isLoading ? (
        <TableSkeleton cols={columns.length} />
      ) : table.getRowModel().rows.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Sin galpones"
          description="Crea el primer galpón para empezar a gestionar las jaulas de tu granja."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={isAdmin && environments.length > 0 && (
            <BarnDialog farmId={farmId} environments={environments} onDone={() => refetch()}>
              <Button size="sm"><Plus className="mr-1.5 size-4" /> Nuevo galpón</Button>
            </BarnDialog>
          )}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border">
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
        </div>
      )}

      {!isLoading && filtered.length > 0 && (
        <PaginationControls
          pageIndex={pagination.pageIndex} pageSize={pagination.pageSize}
          pageCount={table.getPageCount()} filteredCount={filtered.length}
          onPageChange={(p) => setPagination((prev) => ({ ...prev, pageIndex: p }))}
          onPageSizeChange={(s) => setPagination({ pageIndex: 0, pageSize: s })}
        />
      )}

      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Tipo de ambiente</Label>
              <div className="space-y-1">
                {envTypes.map((type) => (
                  <div key={type} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`ft-${type}`} checked={filterTypes.includes(type)}
                      onCheckedChange={() => { setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`ft-${type}`} className="cursor-pointer"><Badge variant={TYPE_VARIANT[type]}>{ENV_TYPE_LABELS[type]}</Badge></Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DrawerFooter className="border-t">
            <Button variant="outline" onClick={() => { setFilterTypes([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="w-full">Limpiar filtros</Button>
            <DrawerClose asChild><Button className="w-full" onClick={() => setDrawerOpen(false)}>Aplicar</Button></DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {confirmDel && (
        <ConfirmDelete open title="Eliminar galpón"
          description={`¿Eliminar "${confirmDel.code}"? Se eliminarán todas sus jaulas. Esta acción no se puede deshacer.`}
          onConfirm={() => delBarn.mutate(confirmDel.id)} isPending={delBarn.isPending} onClose={() => setConfirmDel(null)} />
      )}
    </div>
  );
}
