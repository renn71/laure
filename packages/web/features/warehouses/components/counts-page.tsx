"use client";

import { matchesSearch } from "@/lib/search";
import { LoginRedirect } from "@/components/login-redirect";
import { FilterBar, FilterSelect, PageHeader, SearchField, Toolbar } from "@/components/ds";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/data-table-helpers";
import { cn } from "@/lib/utils";
import { canMe } from "@/features/access/lib/can";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { INVENTORY_CATEGORIES, INVENTORY_CATEGORY_LABELS, type InventoryCategory } from "@/features/inventory/types";
import { createCount, listCounts } from "../lib/api";
import { useInventoryContext } from "../hooks/use-warehouses";
import { COUNT_STATUS_LABELS, type CountStatus } from "../types";
import { WarehouseSelect } from "./warehouse-select";

export const COUNT_STATUS_STYLE: Record<CountStatus, string> = {
  DRAFT: "bg-warning-soft text-warning-soft-foreground",
  APPLIED: "bg-success-soft text-success-soft-foreground",
  CANCELLED: "bg-muted text-muted-foreground",
};

const ALL = "__all__";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

function NewCountDialog({ farmId, onClose }: { farmId: string; onClose: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { context } = useInventoryContext(farmId);
  const warehouses = context?.warehouses ?? [];
  const [warehouseId, setWarehouseId] = useState("");
  const [category, setCategory] = useState(ALL);
  const [includeAll, setIncludeAll] = useState(false);
  const [notes, setNotes] = useState("");
  const target = warehouseId || context?.preferredWarehouseId || warehouses[0]?.id || "";

  const create = useMutation({
    mutationFn: () =>
      createCount(farmId, {
        warehouseId: target,
        ...(category !== ALL ? { category: category as InventoryCategory } : {}),
        includeAll,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }),
    onSuccess: async (c) => {
      await qc.invalidateQueries({ queryKey: ["counts", farmId] });
      router.push(`/almacen/conteos/${c.id}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo conteo físico</DialogTitle>
          <DialogDescription>Se toma una foto del stock actual del almacén; luego cargas lo que contaste y se ajustan las diferencias.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-1">
          <div className="space-y-1.5">
            <Label>Almacén</Label>
            <WarehouseSelect warehouses={warehouses} value={target} onChange={setWarehouseId} />
          </div>
          <div className="space-y-1.5">
            <Label>Categoría</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todas</SelectItem>
                {INVENTORY_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{INVENTORY_CATEGORY_LABELS[c]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-3">
            <span>
              <span className="block text-[13px] font-medium">Incluir todos los insumos</span>
              <span className="block text-xs text-muted-foreground">También los que este almacén nunca tuvo (por si aparecen al contar).</span>
            </span>
            <Switch checked={includeAll} onCheckedChange={setIncludeAll} />
          </label>
          <div className="space-y-1.5">
            <Label htmlFor="count-notes">Notas</Label>
            <Input id="count-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. Cierre de mes" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={!target || create.isPending} onClick={() => create.mutate()}>Empezar conteo</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CountsPage() {
  const router = useRouter();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const canManage = canMe(me, "warehouse.counts.create");
  const [newOpen, setNewOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<CountStatus | "">("");

  const { data: counts = [], isLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["counts", farmId],
    queryFn: () => listCounts(farmId!),
  });

  const filtered = counts.filter((c) => (!status || c.status === status) && matchesSearch(search, `C-${c.number}`, c.warehouse.name, c.notes));
  const hasFilters = !!search.trim() || !!status;
  const clearAll = () => { setSearch(""); setStatus(""); };

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Conteos físicos"
        description="Inventario físico por almacén y ajuste de diferencias"
        actions={<>{canManage && <Button type="button" onClick={() => setNewOpen(true)}><Plus className="size-3.5" />Nuevo<span className="hidden sm:inline"> conteo</span></Button>}</>}
      />

      {counts.length > 0 && (
        <Toolbar>
          <SearchField value={search} onChange={setSearch} placeholder="Buscar por número o almacén…" />
          <FilterBar count={status ? 1 : 0} canClear={hasFilters} onClear={clearAll}>
            <FilterSelect label="Estado" allLabel="Todos" value={status} onChange={setStatus} options={(Object.keys(COUNT_STATUS_LABELS) as CountStatus[]).map((s) => ({ value: s, label: COUNT_STATUS_LABELS[s] }))} />
          </FilterBar>
        </Toolbar>
      )}

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Sin conteos"
          description="Haz un conteo físico para cuadrar el stock del sistema con lo que realmente hay en el almacén."
          hasFilters={hasFilters}
          onClear={clearAll}
          action={canManage && <Button type="button" variant="outline" size="sm" onClick={() => setNewOpen(true)}><Plus className="size-3.5" />Nuevo conteo</Button>}
        />
      ) : (
        <ul className="divide-y rounded-lg border">
          {filtered.map((c) => (
            <li key={c.id}>
              <Link href={`/almacen/conteos/${c.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/40">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums">C-{c.number}</span>
                    <span className={cn("inline-flex items-center rounded-[6px] px-2 py-0.5 text-[11px] font-medium leading-4", COUNT_STATUS_STYLE[c.status])}>
                      {COUNT_STATUS_LABELS[c.status]}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {c.warehouse.name} · {formatDate(c.createdAt)}{c.notes ? ` · ${c.notes}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right text-xs text-muted-foreground">
                  <p className="tabular-nums"><span className="font-medium text-foreground">{c.summary.counted}</span>/{c.summary.total} contados</p>
                  {c.summary.withDifference > 0 && <p className="tabular-nums">{c.summary.withDifference} con diferencia</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {newOpen && <NewCountDialog farmId={farmId} onClose={() => setNewOpen(false)} />}
    </div>
  );
}
