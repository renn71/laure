"use client";

import { fmtQty } from "@/lib/format";
import { LoginRedirect } from "@/components/login-redirect";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Save, Search, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { canMe } from "@/features/access/lib/can";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { INVENTORY_CATEGORY_LABELS } from "@/features/inventory/types";
import { applyCount, cancelCount, getCount, saveCountLines } from "../lib/api";
import { COUNT_STATUS_LABELS } from "../types";
import { COUNT_STATUS_STYLE } from "./counts-page";

type Filter = "all" | "pending" | "diff";
const round = (n: number) => Math.round(n * 1000) / 1000;

export function CountDetailPage({ id }: { id: string }) {
  const qc = useQueryClient();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const canManage = canMe(me, "warehouse.manage");

  const { data: count, isLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["count", farmId, id],
    queryFn: () => getCount(farmId!, id),
  });

  // Cambios locales sin guardar (texto, para permitir vacío = sin contar); lo demás sale del servidor.
  const [edits, setEdits] = useState<Record<string, string>>({});
  const dirty = Object.keys(edits).length > 0;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [confirm, setConfirm] = useState<"apply" | "cancel" | null>(null);

  const draft = useMemo(() => {
    const base = Object.fromEntries((count?.lines ?? []).map((l) => [l.itemId, l.countedQuantity == null ? "" : String(l.countedQuantity)]));
    return { ...base, ...edits };
  }, [count, edits]);

  const editable = count?.status === "DRAFT" && canManage;

  const rows = useMemo(() => {
    if (!count) return [];
    const q = search.trim().toLowerCase();
    return count.lines
      .map((l) => {
        const raw = draft[l.itemId] ?? "";
        const counted = raw === "" ? null : Number(raw);
        const diff = counted == null || Number.isNaN(counted) ? null : round(counted - l.systemQuantity);
        return { ...l, raw, counted, diff };
      })
      .filter((r) => !q || r.item.name.toLowerCase().includes(q))
      .filter((r) => filter === "all" || (filter === "pending" ? r.counted == null : r.diff != null && r.diff !== 0));
  }, [count, draft, search, filter]);

  const totals = useMemo(() => {
    const lines = count?.lines ?? [];
    const counted = lines.filter((l) => (draft[l.itemId] ?? "") !== "").length;
    const diffs = lines.filter((l) => {
      const raw = draft[l.itemId] ?? "";
      return raw !== "" && round(Number(raw) - l.systemQuantity) !== 0;
    }).length;
    return { total: lines.length, counted, diffs };
  }, [count, draft]);

  function payload() {
    return {
      lines: (count?.lines ?? []).map((l) => {
        const raw = draft[l.itemId] ?? "";
        const n = Number(raw);
        return { itemId: l.itemId, countedQuantity: raw === "" || Number.isNaN(n) || n < 0 ? null : n };
      }),
    };
  }

  const refresh = async () => {
    await Promise.all(["count", "counts", "inventory", "warehouses", "warehouse", "kardex"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  };

  const save = useMutation({
    mutationFn: () => saveCountLines(farmId!, id, payload()),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["count", farmId, id] }); setEdits({}); toast.success("Conteo guardado"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const apply = useMutation({
    mutationFn: async () => {
      if (dirty) await saveCountLines(farmId!, id, payload());
      return applyCount(farmId!, id);
    },
    onSuccess: async (c) => {
      setConfirm(null); await refresh(); setEdits({});
      toast.success(c.summary.withDifference > 0 ? `Conteo aplicado: ${c.summary.withDifference} ajuste(s)` : "Conteo aplicado sin diferencias");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const cancel = useMutation({
    mutationFn: () => cancelCount(farmId!, id),
    onSuccess: async () => { setConfirm(null); await refresh(); setEdits({}); toast.success("Conteo anulado"); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (meLoading) return null;
  if (!me) return <LoginRedirect />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  function diffCell(diff: number | null, unit: string) {
    if (diff == null) return <span className="text-muted-foreground">—</span>;
    if (diff === 0) return <span className="text-muted-foreground">0</span>;
    return (
      <span className={cn("font-medium tabular-nums", diff > 0 ? "text-success-soft-foreground" : "text-danger-soft-foreground")}>
        {diff > 0 ? "+" : ""}{fmtQty(diff)} <span className="font-normal text-muted-foreground">{unit}</span>
      </span>
    );
  }

  function qtyInput(itemId: string, raw: string) {
    return (
      <Input
        type="number" min="0" step="any" inputMode="decimal"
        value={raw}
        disabled={!editable}
        onChange={(e) => setEdits((d) => ({ ...d, [itemId]: e.target.value }))}
        placeholder="—"
        className="h-8 w-24 text-right tabular-nums"
        aria-label="Cantidad contada"
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-20 md:pb-0">
      <Link href="/almacen/conteos" className="inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />Conteos
      </Link>

      {isLoading || !count ? (
        <div className="space-y-3"><Skeleton className="h-10 w-64" /><Skeleton className="h-64 w-full" /></div>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight tabular-nums">Conteo C-{count.number}</h1>
                <span className={cn("inline-flex items-center rounded-[6px] px-2 py-0.5 text-[11px] font-medium leading-4", COUNT_STATUS_STYLE[count.status])}>
                  {COUNT_STATUS_LABELS[count.status]}
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {count.warehouse.name}{count.notes ? ` · ${count.notes}` : ""}
              </p>
            </div>
            {editable && (
              <div className="hidden gap-2 md:flex">
                <Button type="button" variant="ghost" onClick={() => setConfirm("cancel")}><X className="size-3.5" />Anular</Button>
                <Button type="button" variant="outline" disabled={!dirty || save.isPending} onClick={() => save.mutate()}><Save className="size-3.5" />Guardar</Button>
                <Button type="button" disabled={totals.counted === 0} onClick={() => setConfirm("apply")}><Check className="size-3.5" />Aplicar ajustes</Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Insumos</p><p className="mt-1 text-lg font-semibold tabular-nums">{totals.total}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Contados</p><p className="mt-1 text-lg font-semibold tabular-nums">{totals.counted}</p></div>
            <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Con diferencia</p><p className="mt-1 text-lg font-semibold tabular-nums">{totals.diffs}</p></div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 sm:max-w-xs sm:flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar insumo…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
            </div>
            <div className="flex gap-0.5 rounded-md border p-0.5">
              {([["all", "Todos"], ["pending", "Pendientes"], ["diff", "Con diferencia"]] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn("rounded px-2.5 py-1 text-xs font-medium transition-colors", filter === k ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Móvil */}
          <ul className="divide-y rounded-lg border md:hidden">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.item.name}</p>
                  <p className="text-xs text-muted-foreground">Sistema {fmtQty(r.systemQuantity)} {r.item.unit} · {diffCell(r.diff, r.item.unit)}</p>
                </div>
                {qtyInput(r.itemId, r.raw)}
              </li>
            ))}
          </ul>

          {/* Escritorio */}
          <div className="hidden overflow-hidden rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Insumo</TableHead>
                  <TableHead className="hidden lg:table-cell">Categoría</TableHead>
                  <TableHead className="text-right">Sistema</TableHead>
                  <TableHead className="text-right">Contado</TableHead>
                  <TableHead className="text-right">Diferencia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.item.name}</TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">{INVENTORY_CATEGORY_LABELS[r.item.category]}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{fmtQty(r.systemQuantity)} {r.item.unit}</TableCell>
                    <TableCell className="text-right"><div className="flex justify-end">{qtyInput(r.itemId, r.raw)}</div></TableCell>
                    <TableCell className="text-right">{diffCell(r.diff, r.item.unit)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {rows.length === 0 && <p className="py-6 text-center text-[13px] text-muted-foreground">Nada que mostrar con este filtro.</p>}

          {count.status === "APPLIED" && count.appliedAt && (
            <p className="text-xs text-muted-foreground">
              Aplicado el {new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(count.appliedAt))}
              {count.appliedBy ? ` por ${count.appliedBy.firstName} ${count.appliedBy.lastName}` : ""}. Los ajustes están en Movimientos.
            </p>
          )}

          {/* Barra de acciones fija en móvil */}
          {editable && (
            <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t bg-background p-3 md:hidden">
              <Button type="button" variant="outline" className="flex-1" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>Guardar</Button>
              <Button type="button" className="flex-1" disabled={totals.counted === 0} onClick={() => setConfirm("apply")}>Aplicar</Button>
            </div>
          )}
        </>
      )}

      {confirm && count && (
        <Dialog open onOpenChange={(v) => { if (!v) setConfirm(null); }}>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>{confirm === "apply" ? "Aplicar ajustes" : "Anular conteo"}</DialogTitle>
              <DialogDescription>
                {confirm === "apply"
                  ? `Se ajustará el stock de ${count.warehouse.name} en ${totals.diffs} insumo(s) con diferencia. Los no contados (${totals.total - totals.counted}) no se tocan.`
                  : "El conteo se cierra sin modificar el stock."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setConfirm(null)}>Volver</Button>
              {confirm === "apply" ? (
                <Button type="button" disabled={apply.isPending} onClick={() => apply.mutate()}>Aplicar</Button>
              ) : (
                <Button type="button" variant="destructive" disabled={cancel.isPending} onClick={() => cancel.mutate()}>Anular conteo</Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
