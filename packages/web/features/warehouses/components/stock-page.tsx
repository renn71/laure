"use client";

import { matchesSearch } from "@/lib/search";
import { fmtQty } from "@/lib/format";
import { LoginRedirect } from "@/components/login-redirect";
import { FilterBar, FilterSelect, PageHeader, RowActions, SearchField, Toolbar } from "@/components/ds";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Eye, Package, PackagePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, TableSkeleton } from "@/components/ui/data-table-helpers";
import { cn } from "@/lib/utils";
import { canMe } from "@/features/access/lib/can";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listInventory } from "@/features/inventory/lib/api";
import { AddMovementDialog } from "@/features/inventory/components/add-movement-dialog";
import { CreateItemDialog } from "@/features/inventory/components/create-item-dialog";
import { StockSectionTabs } from "@/features/inventory/components/stock-section-tabs";
import { useItemActions } from "@/features/inventory/hooks/use-item-actions";
import { INVENTORY_CATEGORIES, INVENTORY_CATEGORY_LABELS, MOVEMENT_PERMISSIONS, type InventoryCategory, type InventoryItem } from "@/features/inventory/types";
import { useInventoryContext, useWarehouses } from "../hooks/use-warehouses";
import { getValuation } from "../lib/api";
import { bob } from "../types";
import { warehouseFilterOptions } from "./warehouse-select";
import { PendingOrders } from "./pending-orders";
import { TransferDialog } from "./transfer-dialog";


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
  const canTransfer = canMe(me, "warehouse.transfers.create");
  const { warehouses, active } = useWarehouses(farmId);
  const { settings } = useInventoryContext(farmId);
  const canSeeValue = !!settings?.showValuation && canMe(me, "warehouse.stock.costs");
  const { data: valuation } = useQuery({
    enabled: !!farmId && canSeeValue,
    queryKey: ["valuation", farmId],
    queryFn: () => getValuation(farmId!),
  });

  const [warehouseId, setWarehouseId] = useState("");
  const [category, setCategory] = useState<InventoryCategory | "">("");
  const [search, setSearch] = useState("");
  const [stockView, setStockView] = useState<"" | "low" | "archived">("");
  const onlyAlerts = stockView === "low";
  const archived = stockView === "archived";
  const [movementItem, setMovementItem] = useState<InventoryItem | null>(null);
  const [transfer, setTransfer] = useState<{ from?: string; itemId?: string } | null>(null);

  const whFilter = warehouseId || undefined;

  const { data: current = [], isLoading: loadingCurrent } = useQuery({
    enabled: !!farmId,
    queryKey: ["inventory", farmId],
    queryFn: () => listInventory(farmId!),
  });
  const { data: old = [], isLoading: loadingOld } = useQuery({
    enabled: !!farmId && archived,
    queryKey: ["inventory", farmId, "archived"],
    queryFn: () => listInventory(farmId!, undefined, undefined, true),
  });
  const items = archived ? old : current;
  const isLoading = archived ? loadingOld : loadingCurrent;
  const { itemActions, itemDialogs } = useItemActions(farmId);

  const rows = useMemo(() => {
    return items
      .map((item) => {
        const row = whFilter ? item.stocks?.find((s) => s.warehouseId === whFilter) : undefined;
        const qty = whFilter ? row?.quantity ?? 0 : item.stock;
        const min = whFilter ? row?.minStock ?? null : item.minStock;
        const cost = valuation?.items.find((v) => v.itemId === item.id)?.unitCostBob ?? null;
        const value = cost != null ? Math.round(Math.max(qty, 0) * cost * 100) / 100 : null;
        // Lo que está en camino ya es de la granja: no hace falta reponerlo.
        const coming = whFilter ? 0 : item.inTransit ?? 0;
        return { item, qty, min, level: item.archivedAt ? ("none" as const) : levelOf(qty + coming, min), present: whFilter ? !!row : true, value };
      })
      .filter((r) => r.present || r.qty !== 0)
      .filter((r) => !category || r.item.category === category)
      .filter((r) => matchesSearch(search, r.item.name))
      .filter((r) => !onlyAlerts || r.level === "low" || r.level === "out");
  }, [items, whFilter, category, search, onlyAlerts, valuation]);

  const totalValue = rows.reduce((acc, r) => acc + (r.value ?? 0), 0);

  const alertCount = useMemo(
    () => current.filter((i) => { const l = levelOf(i.stock + (i.inTransit ?? 0), i.minStock); return l === "low" || l === "out"; }).length,
    [current],
  );

  const filterCount = [whFilter, category, stockView].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  function clearAll() { setWarehouseId(""); setCategory(""); setSearch(""); setStockView(""); }

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  const multi = active.length > 1;

  function distribution(item: InventoryItem) {
    const parts = (item.stocks ?? []).filter((s) => s.quantity !== 0);
    if (parts.length === 0 && !item.inTransit) return <span className="text-muted-foreground">—</span>;
    return (
      <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        {parts.map((s) => (
          <span key={s.warehouseId} className="whitespace-nowrap">
            {s.warehouse.name} <span className="font-medium text-foreground tabular-nums">{fmtQty(s.quantity)}</span>
          </span>
        ))}
        {!!item.inTransit && <span className="whitespace-nowrap">En camino <span className="font-medium text-foreground tabular-nums">{fmtQty(item.inTransit)}</span></span>}
      </span>
    );
  }

  function rowActions(item: InventoryItem) {
    return (
      <RowActions
        actions={[
          { label: "Ver movimientos", icon: <Eye />, primary: true, permission: "warehouse.movements.view", href: `/almacen/movimientos?insumo=${item.id}${whFilter ? `&almacen=${whFilter}` : ""}` },
          { label: "Registrar movimiento", icon: <PackagePlus />, primary: true, permission: MOVEMENT_PERMISSIONS, hidden: !!item.archivedAt, onSelect: () => setMovementItem(item) },
          ...(canTransfer && multi
            ? [{ label: "Transferir", icon: <ArrowLeftRight />, hidden: item.stock <= 0, onSelect: () => setTransfer({ from: whFilter, itemId: item.id }) }]
            : []),
          ...itemActions(item),
        ]}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Existencias"
        description="Stock de cada insumo por almacén"
        actions={<>{canTransfer && multi && (
            <Button type="button" variant="outline" onClick={() => setTransfer({ from: whFilter })} className="px-2.5 sm:px-3.5" aria-label="Transferir">
              <ArrowLeftRight className="size-3.5" /><span className="hidden sm:inline">Transferir</span>
            </Button>
          )}
          {canMe(me, "warehouse.stock.create") && <CreateItemDialog farmId={farmId} />}</>}
      />

      <PendingOrders farmId={farmId} />

      <StockSectionTabs>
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

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar insumo…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          {multi && <FilterSelect label="Almacén" allLabel="Todos" value={warehouseId} onChange={setWarehouseId} options={warehouseFilterOptions(warehouses, warehouseId)} />}
          <FilterSelect label="Categoría" allLabel="Todas" value={category} onChange={setCategory} options={INVENTORY_CATEGORIES.map((c) => ({ value: c, label: INVENTORY_CATEGORY_LABELS[c] }))} />
          <FilterSelect
            label="Stock"
            allLabel="Todos"
            value={stockView}
            onChange={setStockView}
            options={[{ value: "low", label: "Por reponer", count: alertCount }, { value: "archived", label: "Archivados" }]}
          />
        </FilterBar>
      </Toolbar>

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
                    <p className="shrink-0 text-sm tabular-nums">{fmtQty(qty)} <span className="text-muted-foreground">{item.unit}</span></p>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{INVENTORY_CATEGORY_LABELS[item.category]}</span>
                    <LevelTag level={level} />
                  </div>
                  {!whFilter && multi && <div className="mt-1.5">{distribution(item)}</div>}
                </div>
                {rowActions(item)}
              </li>
            ))}
          </ul>

          <Table containerClassName="hidden md:block">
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
                  <TableCell className="text-right tabular-nums whitespace-nowrap">{fmtQty(qty)} <span className="text-muted-foreground">{item.unit}</span></TableCell>
                  {!whFilter && multi && <TableCell className="hidden lg:table-cell">{distribution(item)}</TableCell>}
                  <TableCell className="text-right tabular-nums text-muted-foreground">{fmtQty(min)}</TableCell>
                  {canSeeValue && (
                    <TableCell className="hidden text-right tabular-nums xl:table-cell">{value != null ? bob(value) : <span className="text-muted-foreground">—</span>}</TableCell>
                  )}
                  <TableCell><LevelTag level={level} /></TableCell>
                  <TableCell className="text-right">{rowActions(item)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}

      </StockSectionTabs>

      {itemDialogs}
      {movementItem && (
        <AddMovementDialog
          farmId={farmId}
          item={movementItem}
          isAdmin={canMe(me, "warehouse.movements.create")}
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
    </div>
  );
}
