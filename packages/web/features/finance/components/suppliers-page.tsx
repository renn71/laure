"use client";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { matchesSearch } from "@/lib/search";
import { Can } from "@/components/can";
import { FilterBar, FilterSelect, PageHeader, RowActions, SearchField, Toolbar } from "@/components/ds";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { SimpleEmpty, LoadingTable } from "@/components/ui/panel-states";

import { useAuth } from "@/hooks/use-auth";
import { createSupplier, deleteSupplier, listSuppliers, updateSupplier } from "../lib/api";
import { SUPPLIER_TYPE_LABELS, TERMS_LABELS, type PaymentTerms, type Supplier, type SupplierType } from "../types";

const SUPPLIER_TYPES = Object.keys(SUPPLIER_TYPE_LABELS) as SupplierType[];

type FormState = {
  name: string;
  legalName: string;
  nit: string;
  supplierType: SupplierType;
  contactName: string;
  phone: string;
  email: string;
  city: string;
  defaultTerms: PaymentTerms;
  creditDays: string;
  notes: string;
};

const EMPTY: FormState = {
  name: "", legalName: "", nit: "", supplierType: "FEED", contactName: "",
  phone: "", email: "", city: "", defaultTerms: "CASH", creditDays: "0", notes: "",
};

export function SuppliersPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<SupplierType | "">("");
  const [termsFilter, setTermsFilter] = useState<PaymentTerms | "">("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [toDelete, setToDelete] = useState<Supplier | null>(null);

  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ["finance", "suppliers", farmId],
    queryFn: () => listSuppliers(farmId),
    enabled: Boolean(farmId),
  });

  const filtered = useMemo(() => {
    return suppliers.filter(
      (s) =>
        matchesSearch(search, s.name, s.nit, s.contactName, s.phone) &&
        (!typeFilter || s.supplierType === typeFilter) &&
        (!termsFilter || s.defaultTerms === termsFilter),
    );
  }, [suppliers, search, typeFilter, termsFilter]);

  const filterCount = [typeFilter, termsFilter].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  const clearAll = () => { setSearch(""); setTypeFilter(""); setTermsFilter(""); };

  const invalidate = () => qc.invalidateQueries({ queryKey: ["finance", "suppliers", farmId] });

  const draft = useFormDraft("finance.supplier", { open: open && !editing, fields: { form: [form, setForm] } });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        legalName: form.legalName.trim() || undefined,
        nit: form.nit.trim() || undefined,
        supplierType: form.supplierType,
        contactName: form.contactName.trim() || undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        city: form.city.trim() || undefined,
        defaultTerms: form.defaultTerms,
        creditDays: Number(form.creditDays) || 0,
        notes: form.notes.trim() || undefined,
      };
      return editing ? updateSupplier(farmId, editing.id, payload) : createSupplier(farmId, payload);
    },
    onSuccess: () => {
      if (!editing) draft.clear();
      toast.success(editing ? "Proveedor actualizado" : "Proveedor creado");
      setOpen(false);
      setEditing(null);
      setForm(EMPTY);
      void invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSupplier(farmId, id),
    onSuccess: () => {
      toast.success("Proveedor dado de baja");
      setToDelete(null);
      void invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY);
    setOpen(true);
  }

  function openEdit(s: Supplier) {
    setEditing(s);
    setForm({
      name: s.name,
      legalName: s.legalName ?? "",
      nit: s.nit ?? "",
      supplierType: s.supplierType,
      contactName: s.contactName ?? "",
      phone: s.phone ?? "",
      email: s.email ?? "",
      city: s.city ?? "",
      defaultTerms: s.defaultTerms,
      creditDays: String(s.creditDays),
      notes: s.notes ?? "",
    });
    setOpen(true);
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Proveedores"
        description="Quién provee alimento, medicamentos y servicios."
        actions={<Can permission="finance.suppliers.create"><Button onClick={openCreate}>
          <Plus className="size-3.5" />
          <DraftLabel form="finance.supplier">Nuevo proveedor</DraftLabel>
        </Button></Can>}
      />

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por nombre, NIT o contacto…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          <FilterSelect
            label="Rubro"
            allLabel="Todos"
            value={typeFilter}
            onChange={setTypeFilter}
            options={(Object.keys(SUPPLIER_TYPE_LABELS) as SupplierType[]).map((v) => ({ value: v, label: SUPPLIER_TYPE_LABELS[v] }))}
          />
          <FilterSelect
            label="Condición"
            allLabel="Todas"
            value={termsFilter}
            onChange={setTermsFilter}
            options={(Object.keys(TERMS_LABELS) as PaymentTerms[]).map((v) => ({ value: v, label: TERMS_LABELS[v] }))}
          />
        </FilterBar>
      </Toolbar>

      {isLoading ? (
        <LoadingTable />
      ) : filtered.length === 0 ? (
        <SimpleEmpty
          title={hasFilters ? "Sin resultados" : "Sin proveedores"}
          description={hasFilters ? "Ningún proveedor coincide con los filtros." : "Registra tu primer proveedor para cargar compras."}
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proveedor</TableHead>
              <TableHead>Rubro</TableHead>
              <TableHead>NIT</TableHead>
              <TableHead>Contacto</TableHead>
              <TableHead>Condición</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((s) => (
              <TableRow key={s.id} className={s.isActive ? "" : "opacity-50"}>
                <TableCell className="font-medium">
                  {s.name}
                  {!s.isActive && <Badge variant="outline" className="ml-2">Inactivo</Badge>}
                </TableCell>
                <TableCell>{SUPPLIER_TYPE_LABELS[s.supplierType]}</TableCell>
                <TableCell className="tabular-nums">{s.nit ?? "—"}</TableCell>
                <TableCell>
                  {s.contactName ?? "—"}
                  {s.phone ? <span className="block text-xs text-muted-foreground">{s.phone}</span> : null}
                </TableCell>
                <TableCell>
                  <Badge variant={s.defaultTerms === "CREDIT" ? "secondary" : "outline"}>
                    {TERMS_LABELS[s.defaultTerms]}
                    {s.defaultTerms === "CREDIT" && s.creditDays > 0 ? ` · ${s.creditDays}d` : ""}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <RowActions
                    actions={[
                      { label: "Editar", icon: <Pencil />, primary: true, permission: "finance.suppliers.edit", onSelect: () => openEdit(s) },
                      { label: "Dar de baja", icon: <Trash2 />, destructive: true, permission: "finance.suppliers.delete", onSelect: () => setToDelete(s) },
                    ]}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar proveedor" : "Nuevo proveedor"}</DialogTitle>
            <DialogDescription>Los datos fiscales se usan en las compras y reportes.</DialogDescription>
          </DialogHeader>
          <DraftNotice draft={draft} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sp-name">Nombre *</Label>
              <Input id="sp-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-legal">Razón social</Label>
              <Input id="sp-legal" value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-nit">NIT</Label>
              <Input id="sp-nit" value={form.nit} onChange={(e) => setForm({ ...form, nit: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Rubro</Label>
              <Select value={form.supplierType} onValueChange={(v) => setForm({ ...form, supplierType: v as SupplierType })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SUPPLIER_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{SUPPLIER_TYPE_LABELS[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-contact">Contacto</Label>
              <Input id="sp-contact" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-phone">Teléfono</Label>
              <Input id="sp-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-email">Email</Label>
              <Input id="sp-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-city">Ciudad</Label>
              <Input id="sp-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Condición habitual</Label>
              <Select value={form.defaultTerms} onValueChange={(v) => setForm({ ...form, defaultTerms: v as PaymentTerms })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Contado</SelectItem>
                  <SelectItem value="CREDIT">Crédito</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-days">Días de crédito</Label>
              <Input
                id="sp-days"
                type="number"
                min={0}
                value={form.creditDays}
                onChange={(e) => setForm({ ...form, creditDays: e.target.value })}
                disabled={form.defaultTerms === "CASH"}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="sp-notes">Notas</Label>
              <Textarea id="sp-notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!form.name.trim() || saveMutation.isPending}
            >
              {editing ? "Guardar" : "Crear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(toDelete)} onOpenChange={(v) => !v && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dar de baja proveedor</DialogTitle>
            <DialogDescription>
              {toDelete?.name} quedará inactivo. Si no tiene compras ni gastos asociados se eliminará por completo.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>Cancelar</Button>
            <Button
              variant="destructive"
              onClick={() => toDelete && deleteMutation.mutate(toDelete.id)}
              disabled={deleteMutation.isPending}
            >
              Dar de baja
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
