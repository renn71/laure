"use client";

import { LoginRedirect } from "@/components/login-redirect";
import { PageHeader } from "@/components/ds";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, History, MoreHorizontal, Package, PackagePlus, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState, TableSkeleton } from "@/components/ui/data-table-helpers";
import { cn } from "@/lib/utils";
import { canMe } from "@/features/access/lib/can";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listInventory } from "@/features/inventory/lib/api";
import { AddMovementDialog } from "@/features/inventory/components/add-movement-dialog";
import { CreateItemDialog } from "@/features/inventory/components/create-item-dialog";
import { ExpiryLotsCard } from "@/features/compliance/components/expiry-lots-card";
import { ReorderCard } from "@/features/medicine/components/reorder-card";
import { INVENTORY_CATEGORIES, INVENTORY_CATEGORY_LABELS, type InventoryCategory, type InventoryItem } from "@/features/inventory/types";
import { useInventoryContext, useWarehouses } from "../hooks/use-warehouses";
import { getValuation } from "../lib/api";
import { bob } from "../types";
import { ALL_WAREHOUSES, WarehouseSelect } from "./warehouse-select";
import { TransferDialog } from "./transfer-dialog";

const ALL = "__all__";

type Level = "ok" | "low" | "out" | "none";

const LEVEL_STYLE: Record<Exclude<Level, "none">, string> = {
  ok: "bg-success-soft text-success-soft-foreground",
  low: "bg-warning-soft text-warning-soft-foreground",
  out: "bg-danger-soft text-danger-soft-foreground",
};
const LEVEL_LABEL: Record<Exclude<Level, "none">, string> = { ok: "Normal", low: "Bajo mínimo", out: "Agotado" };

function LevelTag({ level }: { level: Level }) {
  if (level === "none") return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn("inline-flex w-fit items-center rounded-[6px] px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap", LEVEL_STYLE[level])}>
      {LEVEL_LABEL[level]}
    </span>
  );
}

function levelOf(qty: number, min: number | null | undefined): Level {
  if (qty <= 0) return "out";
  if (min == null) return "none";
  return qty <= min ? "low" : "ok";
}

export function StockPage() {
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const canManage = canMe(me, "warehouse.manage");
  const { warehouses, active } = useWarehouses(farmId);
  const { settings } = useInventoryContext(farmId);
  const canSeeValue = !!settings?.showValuation && (canManage || canMe(me, "finance.view"));
  const { data: valuation } = useQuery({
    enabled: !!farmId && canSeeValue,
    queryKey: ["valuation", farmId],
    queryFn: () => getValuation(farmId!),
  });

  const [warehouseId, setWarehouseId] = useState(ALL_WAREHOUSES);
  const [category, setCategory] = useState<string>(ALL);
  const [search, setSearch] = useState("");
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [movementItem, setMovementItem] = useState<InventoryItem | null>(null);
  const [transfer, setTransfer] = useState<{ from?: string; itemId?: string } | null>(null);

  const whFilter = warehouseId === ALL_WAREHOUSES ? undefined : warehouseId;

  const { data: items = [], isLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["inventory", farmId],
    queryFn: () => listInventory(farmId!),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .map((item) => {
        const row = whFilter ? item.stocks?.find((s) => s.warehouseId === whFilter) : undefined;
        const qty = whFilter ? row?.quantity ?? 0 : item.stock;
        const min = whFilter ? row?.minStock ?? null : item.minStock;
        const cost = valuation?.items.find((v) => v.itemId === item.id)?.unitCostBob ?? null;
        const value = cost != null ? Math.round(Math.max(qty, 0) * cost * 100) / 100 : null;
        return { item, qty, min, level: levelOf(qty, min), present: whFilter ? !!row : true, value };
      })
      .filter((r) => r.present || r.qty !== 0)
      .filter((r) => category === ALL || r.item.category === category)
      .filter((r) => !q || r.item.name.toLowerCase().includes(q))
      .filter((r) => !onlyAlerts || r.level === "low" || r.level === "out");
  }, [items, whFilter, category, search, onlyAlerts, valuation]);

  const totalValue = rows.reduce((acc, r) => acc + (r.value ?? 0), 0);

  const alertCount = useMemo(
    () => items.filter((i) => { const l = levelOf(i.stock, i.minStock); return l === "low" || l === "out"; }).length,
    [items],
  );

  const hasFilters = !!(whFilter || category !== ALL || search.trim() || onlyAlerts);
  function clearAll() { setWarehouseId(ALL_WAREHOUSES); setCategory(ALL); setSearch(""); setOnlyAlerts(false); }

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  const multi = active.length > 1;

  function distribution(item: InventoryItem) {
    const parts = (item.stocks ?? []).filter((s) => s.quantity !== 0);
    if (parts.length === 0) return <span className="text-muted-foreground">—</span>;
    return (
      <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        {parts.map((s) => (
          <span key={s.warehouseId} className="whitespace-nowrap">
            {s.warehouse.name} <span className="font-medium text-foreground tabular-nums">{s.quantity}</span>
          </span>
        ))}
      </span>
    );
  }

  function rowMenu(item: InventoryItem) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Acciones">
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => setMovementItem(item)}><PackagePlus />Registrar movimiento</DropdownMenuItem>
          {canManage && multi && item.stock > 0 && (
            <DropdownMenuItem onSelect={() => setTransfer({ from: whFilter, itemId: item.id })}><ArrowLeftRight />Transferir</DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href={`/almacen/movimientos?insumo=${item.id}${whFilter ? `&almacen=${whFilter}` : ""}`}><History />Ver kardex</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Existencias"
        description="Stock de cada insumo por almacén"
        actions={<>{canManage && multi && (
            <Button type="button" variant="outline" onClick={() => setTransfer({ from: whFilter })} className="px-2.5 sm:px-3.5" aria-label="Transferir">
              <ArrowLeftRight className="size-3.5" /><span className="hidden sm:inline">Transferir</span>
            </Button>
          )}
          {canManage && <CreateItemDialog farmId={farmId} />}</>}
      />

      {canSeeValue && valuation && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Valor {whFilter ? "en el almacén" : "del inventario"}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{bob(totalValue)}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Método</p>
            <p className="mt-1 text-[13px] font-medium">{valuation.method === "AVERAGE" ? "Costo promedio" : "Último costo"}</p>
          </div>
          {valuation.itemsWithoutCost > 0 && (
            <div className="col-span-2 rounded-lg border p-3 sm:col-span-1">
              <p className="text-xs text-muted-foreground">Sin costo registrado</p>
              <p className="mt-1 text-[13px]"><span className="font-medium tabular-nums">{valuation.itemsWithoutCost}</span> insumo(s) no suman al valor</p>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 sm:max-w-xs sm:flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar insumo…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          {multi && <WarehouseSelect warehouses={warehouses} value={warehouseId} onChange={setWarehouseId} allowAll className="sm:w-52" />}
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="sm:w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas las categorías</SelectItem>
              {INVENTORY_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{INVENTORY_CATEGORY_LABELS[c as InventoryCategory]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setOnlyAlerts((v) => !v)}
          className={cn("shrink-0", onlyAlerts && "border-foreground/20 bg-accent text-foreground")}
        >
          Alertas{alertCount > 0 && <span className="rounded-full bg-muted px-1.5 text-[10px] tabular-nums">{alertCount}</span>}
        </Button>
        {hasFilters && <Button type="button" variant="ghost" onClick={clearAll} className="shrink-0"><X className="size-3.5" />Limpiar</Button>}
      </div>

      {isLoading ? (
        <TableSkeleton cols={6} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Sin insumos"
          description="Registra insumos y sus entradas para ver el stock por almacén."
          hasFilters={hasFilters}
          onClear={clearAll}
        />
      ) : (
        <>
          <ul className="divide-y rounded-lg border md:hidden">
            {rows.map(({ item, qty, level }) => (
              <li key={item.id} className="flex items-center gap-3 py-3 pl-3.5 pr-1.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="shrink-0 text-sm tabular-nums">{qty} <span className="text-muted-foreground">{item.unit}</span></p>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{INVENTORY_CATEGORY_LABELS[item.category]}</span>
                    <LevelTag level={level} />
                  </div>
                  {!whFilter && multi && <div className="mt-1.5">{distribution(item)}</div>}
                </div>
                {rowMenu(item)}
              </li>
            ))}
          </ul>

          <div className="hidden overflow-hidden rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Insumo</TableHead>
                  <TableHead className="hidden lg:table-cell">Categoría</TableHead>
                  <TableHead className="text-right">{whFilter ? "En almacén" : "Total"}</TableHead>
                  {!whFilter && multi && <TableHead className="hidden lg:table-cell">Por almacén</TableHead>}
                  <TableHead className="text-right">Mínimo</TableHead>
                  {canSeeValue && <TableHead className="hidden text-right xl:table-cell">Valor</TableHead>}
                  <TableHead>Estado</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ item, qty, min, level, value }) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">{INVENTORY_CATEGORY_LABELS[item.category]}</TableCell>
                    <TableCell className="text-right tabular-nums whitespace-nowrap">{qty} <span className="text-muted-foreground">{item.unit}</span></TableCell>
                    {!whFilter && multi && <TableCell className="hidden lg:table-cell">{distribution(item)}</TableCell>}
                    <TableCell className="text-right tabular-nums text-muted-foreground">{min ?? "—"}</TableCell>
                    {canSeeValue && (
                      <TableCell className="hidden text-right tabular-nums xl:table-cell">{value != null ? bob(value) : <span className="text-muted-foreground">—</span>}</TableCell>
                    )}
                    <TableCell><LevelTag level={level} /></TableCell>
                    <TableCell className="text-right">{rowMenu(item)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {movementItem && (
        <AddMovementDialog
          farmId={farmId}
          item={movementItem}
          isAdmin={canManage}
          warehouseId={whFilter}
          open
          onOpenChange={(v) => { if (!v) setMovementItem(null); }}
        />
      )}
      {transfer && (
        <TransferDialog
          farmId={farmId}
          open
          initialFromId={transfer.from}
          initialItemId={transfer.itemId}
          onOpenChange={(v) => { if (!v) setTransfer(null); }}
        />
      )}
      <ReorderCard />
      <ExpiryLotsCard />
    </div>
  );
}
