"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type SortingState, type PaginationState, type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2, LayoutGrid, List, Pencil, Plus, Search, SlidersHorizontal, Trash2, X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls, TableSkeleton } from "@/components/ui/data-table-helpers";

import { useAuth } from "@/hooks/use-auth";
import { createCustomer, deleteCustomer, listCustomers, updateCustomer } from "../lib/api";
import { CUSTOMER_TYPE_LABELS, type Customer, type CustomerType } from "../types";

const CUSTOMER_TYPES = Object.keys(CUSTOMER_TYPE_LABELS) as CustomerType[];

const TYPE_VARIANT: Record<CustomerType, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  FRIGORIFICO: "destructive", TRADER: "secondary", DIRECT: "success", EXPORT: "default", OTHER: "outline",
};

type ViewMode = "table" | "grid";

// ── Grid components ───────────────────────────────────────────────────────────

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <Card key={i} className="flex flex-col">
          <CardHeader className="px-3 pt-3 pb-1.5 space-y-1.5">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-16" />
          </CardHeader>
          <CardContent className="px-3 pb-3 flex flex-col gap-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-24" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function CustomerCard({ customer, onEdit, onDelete }: { customer: Customer; onEdit: () => void; onDelete: () => void }) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="px-3 pt-3 pb-1.5">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0">
            <CardTitle className="text-sm font-semibold truncate leading-tight">{customer.name}</CardTitle>
            <div className="mt-1">
              <Badge variant={TYPE_VARIANT[customer.customerType]} className="text-[10px] px-1.5 py-0">
                {CUSTOMER_TYPE_LABELS[customer.customerType]}
              </Badge>
            </div>
          </div>
          <div className="flex shrink-0 -mt-0.5 -mr-0.5 gap-0">
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={onEdit}>
              <Pencil className="size-3" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive" onClick={onDelete}>
              <Trash2 className="size-3" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-3 flex flex-col gap-1.5 text-xs">
        <div className="flex justify-between text-muted-foreground">
          <span>NIT</span>
          <span>{customer.nit ?? "—"}</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>Contacto</span>
          <span className="truncate max-w-[120px] text-right">{customer.phone ?? customer.contactName ?? "—"}</span>
        </div>
        {customer.senasagCode && (
          <div className="flex justify-between text-muted-foreground">
            <span>SENASAG</span>
            <span>{customer.senasagCode}</span>
          </div>
        )}
        {(customer.city || customer.department) && (
          <div className="flex justify-between text-muted-foreground pt-0.5 border-t">
            <span>{[customer.city, customer.department].filter(Boolean).join(", ")}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Delete confirm dialog ────────────────────────────────────────────────────

function DeleteDialog({ customer, onConfirm, onClose, deleting }: {
  customer: Customer; onConfirm: () => void; onClose: () => void; deleting: boolean;
}) {
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Desactivar {customer.name}</DialogTitle>
          <DialogDescription>El cliente dejará de aparecer como destino disponible para nuevos pedidos.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" variant="destructive" disabled={deleting} onClick={onConfirm}>Desactivar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function CustomersPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();

  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [filterTypes, setFilterTypes] = useState<CustomerType[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["customers", farmId],
    queryFn: () => listCustomers(farmId),
    enabled: !!farmId,
  });

  const saveMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      edit ? updateCustomer(farmId, edit.id, body) : createCustomer(farmId, body as Parameters<typeof createCustomer>[1]),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers", farmId] });
      toast.success(edit ? "Cliente actualizado" : "Cliente creado");
      setOpen(false);
      setEdit(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => deleteCustomer(farmId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers", farmId] });
      toast.success("Cliente desactivado");
      setDeleteTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    let rows = customers;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter((c) =>
        c.name.toLowerCase().includes(q)
        || (c.nit ?? "").toLowerCase().includes(q)
        || (c.contactName ?? "").toLowerCase().includes(q)
        || (c.phone ?? "").toLowerCase().includes(q)
        || (c.senasagCode ?? "").toLowerCase().includes(q));
    }
    if (filterTypes.length > 0) rows = rows.filter((c) => filterTypes.includes(c.customerType));
    return rows;
  }, [customers, search, filterTypes]);

  const columns = useMemo<ColumnDef<Customer>[]>(() => [
    {
      accessorKey: "name",
      header: ({ column }) => <SortableHeader column={column} title="Nombre" />,
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: "customerType",
      header: ({ column }) => <SortableHeader column={column} title="Tipo" />,
      cell: ({ row }) => <Badge variant={TYPE_VARIANT[row.original.customerType]}>{CUSTOMER_TYPE_LABELS[row.original.customerType]}</Badge>,
    },
    {
      accessorKey: "nit",
      header: ({ column }) => <SortableHeader column={column} title="NIT" />,
      cell: ({ row }) => row.original.nit ?? <span className="text-muted-foreground">—</span>,
    },
    {
      id: "contact", header: "Contacto", enableSorting: false,
      cell: ({ row }) => row.original.phone ?? row.original.contactName ?? <span className="text-muted-foreground">—</span>,
    },
    {
      id: "senasagCode", header: "Cód. SENASAG", enableSorting: false,
      cell: ({ row }) => row.original.senasagCode ?? <span className="text-muted-foreground">—</span>,
    },
    {
      id: "actions", header: "", enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-0.5">
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Editar" onClick={() => { setEdit(row.original); setOpen(true); }}>
            <Pencil className="size-3.5" />
          </Button>
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="Desactivar" onClick={() => setDeleteTarget(row.original)}>
            <Trash2 className="size-3.5 text-destructive" />
          </Button>
        </div>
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
  function clearAll() { setSearch(""); setFilterTypes([]); setPagination((p) => ({ ...p, pageIndex: 0 })); }

  const sortedRows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clientes</h1>
          <p className="text-sm text-muted-foreground">{customers.length} compradores y mataderos registrados</p>
        </div>
        <Button onClick={() => { setEdit(null); setOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Nuevo cliente
        </Button>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Buscar por nombre, NIT, contacto…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPagination((p) => ({ ...p, pageIndex: 0 })); }}
            className="pl-8"
          />
          {search && (
            <button type="button" onClick={() => { setSearch(""); setPagination((p) => ({ ...p, pageIndex: 0 })); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="size-3.5" />
            </button>
          )}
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
      {isLoading ? (
        viewMode === "table" ? <TableSkeleton cols={columns.length} /> : <GridSkeleton />
      ) : sortedRows.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Sin clientes"
          description="Registra el primer comprador o matadero para empezar a generar pedidos."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={<Button onClick={() => { setEdit(null); setOpen(true); }}><Plus className="h-4 w-4 mr-1" /> Nuevo cliente</Button>}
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
                <TableRow key={row.id}>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {sortedRows.map((row) => (
            <CustomerCard
              key={row.original.id}
              customer={row.original}
              onEdit={() => { setEdit(row.original); setOpen(true); }}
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
          onPageChange={(p) => setPagination((prev) => ({ ...prev, pageIndex: p }))}
          onPageSizeChange={(s) => setPagination({ pageIndex: 0, pageSize: s })}
        />
      )}

      {/* Filter drawer */}
      <Drawer open={drawerOpen} onOpenChange={(v) => !v && setDrawerOpen(false)} direction="right">
        <DrawerContent className="flex flex-col gap-0 p-0">
          <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Tipo de cliente</Label>
              <div className="space-y-1">
                {CUSTOMER_TYPES.map((type) => (
                  <div key={type} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                    onClick={() => { setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]); setPagination((p) => ({ ...p, pageIndex: 0 })); }}>
                    <Checkbox id={`ct-${type}`} checked={filterTypes.includes(type)} onCheckedChange={() => { setFilterTypes((p) => p.includes(type) ? p.filter((t) => t !== type) : [...p, type]); setPagination((p) => ({ ...p, pageIndex: 0 })); }} />
                    <Label htmlFor={`ct-${type}`} className="cursor-pointer"><Badge variant={TYPE_VARIANT[type]}>{CUSTOMER_TYPE_LABELS[type]}</Badge></Label>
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

      <CustomerDialog
        open={open}
        onOpenChange={setOpen}
        customer={edit}
        onSave={(body) => saveMut.mutate(body)}
        saving={saveMut.isPending}
      />

      {deleteTarget && (
        <DeleteDialog
          customer={deleteTarget}
          deleting={delMut.isPending}
          onConfirm={() => delMut.mutate(deleteTarget.id)}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

function CustomerDialog({
  open, onOpenChange, customer, onSave, saving,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  customer: Customer | null;
  onSave: (body: Record<string, unknown>) => void;
  saving: boolean;
}) {
  const [name, setName] = useState("");
  const [customerType, setCustomerType] = useState<CustomerType>("TRADER");
  const [nit, setNit] = useState("");
  const [phone, setPhone] = useState("");
  const [senasagCode, setSenasagCode] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [city, setCity] = useState("");
  const [department, setDepartment] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setName(customer?.name ?? "");
    setCustomerType(customer?.customerType ?? "TRADER");
    setNit(customer?.nit ?? "");
    setPhone(customer?.phone ?? "");
    setSenasagCode(customer?.senasagCode ?? "");
    setOwnerName(customer?.ownerName ?? "");
    setCity(customer?.city ?? "");
    setDepartment(customer?.department ?? "");
    setNotes(customer?.notes ?? "");
  }, [customer, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{customer ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div><Label>Nombre *</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div>
            <Label>Tipo</Label>
            <Select value={customerType} onValueChange={(v) => setCustomerType(v as CustomerType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CUSTOMER_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{CUSTOMER_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div><Label>NIT</Label><Input value={nit} onChange={(e) => setNit(e.target.value)} /></div>
          <div><Label>Teléfono</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <div><Label>Cód. SENASAG (matadero)</Label><Input value={senasagCode} onChange={(e) => setSenasagCode(e.target.value)} /></div>
          <div><Label>Propietario legal</Label><Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Ciudad</Label><Input value={city} onChange={(e) => setCity(e.target.value)} /></div>
            <div><Label>Departamento</Label><Input value={department} onChange={(e) => setDepartment(e.target.value)} /></div>
          </div>
          <div><Label>Notas</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!name.trim() || saving} onClick={() => onSave({
            name: name.trim(), customerType, nit: nit || undefined, phone: phone || undefined,
            senasagCode: senasagCode || undefined, ownerName: ownerName || undefined,
            city: city || undefined, department: department || undefined, notes: notes || undefined,
          })}>
            {saving ? "Guardando…" : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
