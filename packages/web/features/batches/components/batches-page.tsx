"use client";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { matchesSearch } from "@/lib/search";
import { Can } from "@/components/can";
import { FilterBar, FilterSelect, PageHeader, RowActions, SearchField, Toolbar } from "@/components/ds";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type SortingState,
  type ColumnDef,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Eye, Package, Plus, Scale, Scissors, Skull, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { SortableHeader } from "@/components/ui/sortable-header";
import { EmptyState, PaginationControls } from "@/components/ui/data-table-helpers";

import { MORTALITY_CAUSE_LABELS, type MortalityCause } from "@/features/animals/lib/api";
import { dateInputToIso, todayInput } from "@/features/finance/lib/format";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listEnvironments, listPens } from "@/features/infrastructure/lib/api";
import { ENV_TYPE_LABELS } from "@/features/infrastructure/types";
import {
  listBatches,
  createWeaning,
  createBatch,
  transferBatch,
  closeBatch,
  addBatchWeight,
  registerBatchDeaths,
  splitBatch,
} from "../lib/api";
import { BatchDetailDialog } from "./batch-detail-dialog";
import {
  BATCH_ORIGIN_LABELS,
  BATCH_STATUS_LABELS,
  BATCH_STATUSES,
} from "../types";
import type { BatchRow, BatchStatus } from "../types";

const DEPARTMENTS = ["Beni", "Chuquisaca", "Cochabamba", "La Paz", "Oruro", "Pando", "Potosí", "Santa Cruz", "Tarija"];

// ── helpers ───────────────────────────────────────────────────────────────────

const STATUS_VARIANT: Record<BatchStatus, "success" | "default" | "secondary" | "outline"> = {
  ACTIVE: "success",
  TRANSFERRED: "default",
  SOLD: "secondary",
  CLOSED: "outline",
};

function fmt(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

function daysAgo(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

// ── Create / Weaning dialog ───────────────────────────────────────────────────

function CreateBatchDialog({ farmId, onClose }: { farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"weaning" | "external">("weaning");
  const [code, setCode] = useState("");
  const [environmentId, setEnvironmentId] = useState("");
  const [penId, setPenId] = useState("none");
  const [quantity, setQuantity] = useState("");
  const [avgWeight, setAvgWeight] = useState("");
  const [purchaseCost, setPurchaseCost] = useState("");
  const [origin, setOrigin] = useState({ originFarmName: "", originSenasagCode: "", originDepartment: "", entryGmaNumber: "" });
  const [notes, setNotes] = useState("");

  const draft = useFormDraft("batches.new", {
    fields: { mode: [mode, setMode], code: [code, setCode], environmentId: [environmentId, setEnvironmentId], penId: [penId, setPenId], quantity: [quantity, setQuantity], avgWeight: [avgWeight, setAvgWeight], purchaseCost: [purchaseCost, setPurchaseCost], origin: [origin, setOrigin], notes: [notes, setNotes] },
  });

  const { data: envs = [] } = useQuery({
    queryKey: ["environments", farmId],
    queryFn: () => listEnvironments(farmId),
  });

  const { data: pens = [] } = useQuery({
    queryKey: ["pens", farmId, environmentId],
    queryFn: () => listPens(farmId, { environmentId }),
    enabled: !!environmentId,
  });

  function handleEnvironmentChange(id: string) {
    setEnvironmentId(id);
    setPenId("none");
  }

  const mut = useMutation({
    mutationFn: () => {
      const qty = parseInt(quantity, 10);
      const wt = avgWeight ? parseFloat(avgWeight) : undefined;
      const pen = penId !== "none" ? penId : undefined;
      if (mode === "weaning") {
        return createWeaning(farmId, { code, environmentId, penId: pen, quantity: qty, avgWeightKg: wt, notes: notes || undefined });
      }
      return createBatch(farmId, {
        code,
        environmentId,
        penId: pen,
        origin: "EXTERNAL",
        initialQuantity: qty,
        avgEntryWeightKg: wt,
        ...(Number(purchaseCost) > 0 ? { purchaseCostBob: Number(purchaseCost) } : {}),
        ...Object.fromEntries(Object.entries(origin).filter(([, v]) => v.trim() !== "")),
        notes: notes || undefined,
      });
    },
    onSuccess: (r) => {
      draft.clear();
      qc.invalidateQueries({ queryKey: ["batches", farmId] });
      const warning = (r as { warning?: string | null }).warning;
      if (warning) toast.warning(warning, { duration: 12000 });
      else toast.success("Lote creado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid = code.trim() !== "" && environmentId !== "" && parseInt(quantity, 10) > 0;

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo lote</DialogTitle>
        </DialogHeader>
        <DraftNotice draft={draft} />
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Tipo de origen</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as "weaning" | "external")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="weaning">Destete</SelectItem>
                <SelectItem value="external">Compra externa</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Código del lote *</Label>
            <Input placeholder="Ej: LOTE-2026-001" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Sección destino *</Label>
            <Select value={environmentId} onValueChange={handleEnvironmentChange}>
              <SelectTrigger><SelectValue placeholder="Seleccionar sección..." /></SelectTrigger>
              <SelectContent>
                {envs.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name ?? e.code} — {ENV_TYPE_LABELS[e.type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {environmentId && pens.length > 0 && (
            <div className="space-y-1.5">
              <Label>Jaula <span className="text-muted-foreground text-xs">(opcional)</span></Label>
              <Select value={penId} onValueChange={setPenId}>
                <SelectTrigger><SelectValue placeholder="Sin jaula asignada" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin jaula asignada</SelectItem>
                  {pens.map((p) => (
                    <SelectItem key={p.id} value={p.id} disabled={p.status === "maintenance"}>
                      {p.code}
                      {p.status === "occupied" && <span className="text-muted-foreground ml-1">(ocupada)</span>}
                      {p.status === "maintenance" && <span className="text-muted-foreground ml-1">(mantenimiento)</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Cantidad *</Label>
              <Input type="number" min={1} placeholder="Ej: 48" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Peso prom. entrada (kg)</Label>
              <Input type="number" step="0.1" min={0} placeholder="Ej: 7.2" value={avgWeight} onChange={(e) => setAvgWeight(e.target.value)} />
            </div>
          </div>
          {mode === "external" && (
            <div className="space-y-1.5">
              <Label>Costo de compra total (Bs)</Label>
              <Input type="number" step="0.01" min={0} placeholder="Lo pagado por los animales" value={purchaseCost} onChange={(e) => setPurchaseCost(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">Entra al costo del lote y se reparte por cabeza al vender.</p>
            </div>
          )}
          {mode === "external" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Granja de origen</Label>
                <Input value={origin.originFarmName} onChange={(e) => setOrigin({ ...origin, originFarmName: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Departamento de origen</Label>
                <Select value={origin.originDepartment} onValueChange={(v) => setOrigin({ ...origin, originDepartment: v })}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
                  <SelectContent>
                    {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Código SENASAG de origen</Label>
                <Input value={origin.originSenasagCode} onChange={(e) => setOrigin({ ...origin, originSenasagCode: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Nº de guía (GMA) de ingreso</Label>
                <Input value={origin.entryGmaNumber} onChange={(e) => setOrigin({ ...origin, entryGmaNumber: e.target.value })} />
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valid || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Guardando..." : "Crear lote"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Transfer dialog ───────────────────────────────────────────────────────────

function TransferDialog({ batch, farmId, onClose }: { batch: BatchRow; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [environmentId, setEnvironmentId] = useState("");
  const [penId, setPenId] = useState("none");
  const [newCode, setNewCode] = useState(`${batch.code}-T`);
  const [notes, setNotes] = useState("");

  const { data: envs = [] } = useQuery({
    queryKey: ["environments", farmId],
    queryFn: () => listEnvironments(farmId),
  });

  const { data: pens = [] } = useQuery({
    queryKey: ["pens", farmId, environmentId],
    queryFn: () => listPens(farmId, { environmentId }),
    enabled: !!environmentId,
  });

  function handleEnvironmentChange(id: string) {
    setEnvironmentId(id);
    setPenId("none");
  }

  const mut = useMutation({
    mutationFn: () =>
      transferBatch(farmId, batch.id, {
        environmentId,
        penId: penId !== "none" ? penId : undefined,
        newCode: newCode || undefined,
        notes: notes || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["batches", farmId] });
      toast.success("Lote transferido");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Transferir lote {batch.code}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {batch.currentQuantity} animales · actualmente en{" "}
            <strong>{batch.environment.name ?? batch.environment.code}</strong>
          </p>
          <div className="space-y-1.5">
            <Label>Sección destino *</Label>
            <Select value={environmentId} onValueChange={handleEnvironmentChange}>
              <SelectTrigger><SelectValue placeholder="Seleccionar sección..." /></SelectTrigger>
              <SelectContent>
                {envs.filter((e) => e.id !== batch.environmentId).map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name ?? e.code} — {ENV_TYPE_LABELS[e.type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {environmentId && pens.length > 0 && (
            <div className="space-y-1.5">
              <Label>Jaula <span className="text-muted-foreground text-xs">(opcional)</span></Label>
              <Select value={penId} onValueChange={setPenId}>
                <SelectTrigger><SelectValue placeholder="Sin jaula asignada" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin jaula asignada</SelectItem>
                  {pens.map((p) => (
                    <SelectItem key={p.id} value={p.id} disabled={p.status === "maintenance"}>
                      {p.code}
                      {p.status === "occupied" && <span className="text-muted-foreground ml-1">(ocupada)</span>}
                      {p.status === "maintenance" && <span className="text-muted-foreground ml-1">(mantenimiento)</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Código del nuevo lote</Label>
            <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!environmentId || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Transfiriendo..." : "Transferir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Weight dialog ─────────────────────────────────────────────────────────────

function WeightDialog({ batch, farmId, onClose }: { batch: BatchRow; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [avgWeight, setAvgWeight] = useState("");
  const [quantity, setQuantity] = useState(String(batch.currentQuantity));
  const [notes, setNotes] = useState("");

  const mut = useMutation({
    mutationFn: () =>
      addBatchWeight(farmId, batch.id, {
        avgWeightKg: parseFloat(avgWeight),
        quantity: parseInt(quantity, 10),
        notes: notes || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["batches", farmId] });
      toast.success("Peso registrado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid = parseFloat(avgWeight) > 0 && parseInt(quantity, 10) > 0;

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Registrar peso — {batch.code}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Peso prom. (kg) *</Label>
              <Input type="number" step="0.1" min={0} placeholder="Ej: 14.5" value={avgWeight} onChange={(e) => setAvgWeight(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Animales pesados *</Label>
              <Input type="number" min={1} max={batch.currentQuantity} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valid || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Guardando..." : "Guardar peso"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Deaths dialog ─────────────────────────────────────────────────────────────

function DeathsDialog({ batch, farmId, onClose }: { batch: BatchRow; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [count, setCount] = useState("1");
  const [cause, setCause] = useState<MortalityCause>("UNKNOWN");
  const [date, setDate] = useState(todayInput);
  const [notes, setNotes] = useState("");

  const mut = useMutation({
    mutationFn: () =>
      registerBatchDeaths(farmId, batch.id, {
        count: Number(count),
        cause,
        notes: notes.trim() || undefined,
        // Hoy: la hora real del registro. Otro día: al mediodía de esa fecha.
        recordedAt: date === todayInput() ? undefined : dateInputToIso(date),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["batches", farmId] });
      qc.invalidateQueries({ queryKey: ["stats", farmId] });
      toast.success(Number(count) === 1 ? "Baja registrada" : "Bajas registradas");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const n = Number(count);
  const valid = Number.isInteger(n) && n > 0 && n <= batch.currentQuantity && !!date && date <= todayInput();

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Registrar bajas — {batch.code}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="deaths-count">Animales muertos *</Label>
              <Input id="deaths-count" type="number" min={1} max={batch.currentQuantity} value={count} onChange={(e) => setCount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deaths-date">Fecha</Label>
              <Input id="deaths-date" type="date" max={todayInput()} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {n === batch.currentQuantity ? "Es todo el lote: se cerrará al guardar." : `El lote tiene ${batch.currentQuantity} animales.`}
          </p>
          <div className="space-y-1.5">
            <Label>Causa</Label>
            <Select value={cause} onValueChange={(v) => setCause(v as MortalityCause)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(MORTALITY_CAUSE_LABELS) as MortalityCause[]).map((c) => (
                  <SelectItem key={c} value={c}>{MORTALITY_CAUSE_LABELS[c]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deaths-notes">Notas</Label>
            <Textarea id="deaths-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button variant="destructive" disabled={!valid || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Guardando…" : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Split dialog ──────────────────────────────────────────────────────────────

function SplitDialog({ batch, farmId, onClose }: { batch: BatchRow; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [quantity, setQuantity] = useState("");
  const [newCode, setNewCode] = useState("");
  const [notes, setNotes] = useState("");

  const mut = useMutation({
    mutationFn: () =>
      splitBatch(farmId, batch.id, {
        quantity: parseInt(quantity, 10),
        newCode: newCode.trim() || undefined,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["batches", farmId] });
      toast.success("Lote dividido");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const qty = parseInt(quantity, 10);
  const valid = qty > 0 && qty < batch.currentQuantity;

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Dividir lote {batch.code}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Cantidad disponible: <strong>{batch.currentQuantity}</strong> animales.
            El lote original mantendrá el resto.
          </p>
          <div className="space-y-1.5">
            <Label>Cantidad a separar *</Label>
            <Input
              type="number"
              min={1}
              max={batch.currentQuantity - 1}
              placeholder={`1 – ${batch.currentQuantity - 1}`}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
            {qty >= batch.currentQuantity && (
              <p className="text-xs text-destructive">Debe ser menor que {batch.currentQuantity}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Código del nuevo lote <span className="text-muted-foreground text-xs">(opcional)</span></Label>
            <Input placeholder="Se genera automáticamente si está vacío" value={newCode} onChange={(e) => setNewCode(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {valid && (
            <div className="rounded-md bg-muted/50 p-3 text-sm space-y-1">
              <p>Lote original: <strong>{batch.currentQuantity - qty}</strong> animales</p>
              <p>Nuevo lote: <strong>{qty}</strong> animales</p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valid || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Dividiendo..." : "Dividir lote"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Close dialog ──────────────────────────────────────────────────────────────

function CloseDialog({ batch, farmId, onClose }: { batch: BatchRow; farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [notes, setNotes] = useState("");

  const mut = useMutation({
    mutationFn: () => closeBatch(farmId, batch.id, { status: "CLOSED", notes: notes || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["batches", farmId] });
      toast.success("Lote cerrado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Cerrar lote {batch.code}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Para registrar una <strong>venta</strong>, use el módulo Ventas (pedido → despacho → liquidación).
          </p>
          <Button asChild variant="secondary" className="w-full">
            <Link href="/ventas/pedidos">Ir a pedidos de venta</Link>
          </Button>
          <div className="space-y-1.5">
            <Label>Cierre sin venta (notas)</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Descarte, transferencia externa, etc." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button variant="destructive" disabled={mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Cerrando..." : "Cerrar sin venta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

type DialogState =
  | { type: "create" }
  | { type: "detail"; batch: BatchRow }
  | { type: "transfer"; batch: BatchRow }
  | { type: "weight"; batch: BatchRow }
  | { type: "deaths"; batch: BatchRow }
  | { type: "split"; batch: BatchRow }
  | { type: "close"; batch: BatchRow }
  | null;

// La pantalla abre con los lotes en curso.
const DEFAULT_STATUS: BatchStatus = "ACTIVE";

export function BatchesPage() {
  const [statusFilter, setStatusFilter] = useState<BatchStatus | "">(DEFAULT_STATUS);
  const [search, setSearch] = useState("");
  const [section, setSection] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [dialog, setDialog] = useState<DialogState>(null);

  const { data: me } = useQuery({ queryKey: ["auth", "me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? "";

  const { data: batches = [], isLoading } = useQuery({
    queryKey: ["batches", farmId, statusFilter],
    queryFn: () => listBatches(farmId, statusFilter ? { status: statusFilter } : {}),
    enabled: !!farmId,
  });

  const columns: ColumnDef<BatchRow>[] = [
    {
      accessorKey: "code",
      header: ({ column }) => <SortableHeader column={column} title="Código" />,
      cell: ({ row }) => <span className="font-mono font-medium">{row.original.code}</span>,
    },
    {
      id: "section",
      header: "Sección / Jaula",
      cell: ({ row }) => (
        <span>
          {row.original.environment.name ?? row.original.environment.code}
          {row.original.pen && (
            <span className="text-muted-foreground text-xs ml-1">· {row.original.pen.code}</span>
          )}
        </span>
      ),
    },
    {
      id: "envType",
      header: "Tipo",
      cell: ({ row }) => <Badge variant="outline">{ENV_TYPE_LABELS[row.original.environment.type]}</Badge>,
    },
    {
      accessorKey: "origin",
      header: "Origen",
      cell: ({ row }) => BATCH_ORIGIN_LABELS[row.original.origin],
    },
    {
      accessorKey: "currentQuantity",
      header: ({ column }) => <SortableHeader column={column} title="Cantidad" />,
      cell: ({ row }) => (
        <span>
          {row.original.currentQuantity}
          {row.original.currentQuantity !== row.original.initialQuantity && (
            <span className="text-muted-foreground text-xs ml-1">(ini. {row.original.initialQuantity})</span>
          )}
        </span>
      ),
    },
    {
      id: "weight",
      header: "Peso prom.",
      cell: ({ row }) => {
        const w = row.original.avgCurrentWeightKg ?? row.original.avgEntryWeightKg;
        return w ? `${w.toFixed(1)} kg` : "—";
      },
    },
    {
      accessorKey: "entryDate",
      header: ({ column }) => <SortableHeader column={column} title="Ingreso" />,
      cell: ({ row }) => (
        <span>
          {fmt(row.original.entryDate)}
          <span className="text-muted-foreground text-xs ml-1">({daysAgo(row.original.entryDate)}d)</span>
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Estado",
      cell: ({ row }) => (
        <Badge variant={STATUS_VARIANT[row.original.status]}>
          {BATCH_STATUS_LABELS[row.original.status]}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const b = row.original;
        const closed = b.status !== "ACTIVE";
        return (
          <RowActions
            actions={[
              { label: "Ver lote", icon: <Eye />, primary: true, onSelect: () => setDialog({ type: "detail", batch: b }) },
              { label: "Registrar peso", icon: <Scale />, primary: true, permission: "batches.lots.weigh", hidden: closed, onSelect: () => setDialog({ type: "weight", batch: b }) },
              { label: "Registrar bajas", icon: <Skull />, permission: "batches.lots.edit", hidden: closed, onSelect: () => setDialog({ type: "deaths", batch: b }) },
              { label: "Dividir lote", icon: <Scissors />, permission: "batches.lots.transfer", hidden: closed, onSelect: () => setDialog({ type: "split", batch: b }) },
              { label: "Transferir de sección", icon: <ArrowRightLeft />, permission: "batches.lots.transfer", hidden: closed, onSelect: () => setDialog({ type: "transfer", batch: b }) },
              { label: "Cerrar lote", icon: <X />, destructive: true, permission: "batches.lots.close", hidden: closed, onSelect: () => setDialog({ type: "close", batch: b }) },
            ]}
          />
        );
      },
    },
  ];

  const filtered = useMemo(
    () => batches.filter((b) => (!section || b.environment.id === section) && matchesSearch(search, b.code, b.environment.name, b.environment.code, b.pen?.code)),
    [batches, section, search],
  );
  const sections = useMemo(
    () => [...new Map(batches.map((b) => [b.environment.id, b.environment.name ?? b.environment.code]))].map(([value, label]) => ({ value, label })),
    [batches],
  );
  const filterCount = [statusFilter !== DEFAULT_STATUS, section].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  const clearAll = () => { setSearch(""); setStatusFilter(DEFAULT_STATUS); setSection(""); setPageIndex(0); };

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, pagination: { pageIndex, pageSize } },
    onSortingChange: setSorting,
    onPaginationChange: (updater) => {
      const next = typeof updater === "function" ? updater({ pageIndex, pageSize }) : updater;
      setPageIndex(next.pageIndex);
      setPageSize(next.pageSize);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const activeBatches = batches.filter((b) => b.status === "ACTIVE");
  const totalAnimals = activeBatches.reduce((s, b) => s + b.currentQuantity, 0);
  const pageCount = Math.ceil(filtered.length / pageSize);

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <PageHeader
        title="Lotes"
        description="Grupos de lechones por sección"
        actions={<Can permission={"batches.lots.create"}><Button onClick={() => setDialog({ type: "create" })}>
          <Plus className="size-3.5" />
          <DraftLabel form="batches.new">Nuevo lote</DraftLabel>
        </Button></Can>}
      />

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-sm font-medium text-muted-foreground">Lotes activos</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {isLoading ? <Skeleton className="h-7 w-12" /> : <p className="text-lg font-semibold tabular-nums">{activeBatches.length}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-sm font-medium text-muted-foreground">Animales en lotes</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {isLoading ? <Skeleton className="h-7 w-16" /> : <p className="text-lg font-semibold tabular-nums">{totalAnimals}</p>}
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <Toolbar>
        <SearchField value={search} onChange={(v) => { setSearch(v); setPageIndex(0); }} placeholder="Buscar por código o jaula…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          <FilterSelect
            label="Estado"
            allLabel="Todos"
            defaultValue={DEFAULT_STATUS}
            value={statusFilter}
            // Las secciones salen de los lotes de cada estado: la elegida podría no existir en el otro.
            onChange={(v) => { setStatusFilter(v); setSection(""); setPageIndex(0); }}
            options={BATCH_STATUSES.map((s) => ({ value: s, label: BATCH_STATUS_LABELS[s] }))}
          />
          <FilterSelect label="Sección" allLabel="Todas" value={section} onChange={(v) => { setSection(v); setPageIndex(0); }} options={sections} />
        </FilterBar>
      </Toolbar>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Sin lotes"
          description="Crea el primer lote con el botón de arriba."
          hasFilters={hasFilters}
          onClear={clearAll}
        />
      ) : (
        <>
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
                <TableRow
                  key={row.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    if (target.closest("button")) return;
                    setDialog({ type: "detail", batch: row.original });
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <PaginationControls
            pageIndex={pageIndex}
            pageSize={pageSize}
            pageCount={pageCount}
            filteredCount={filtered.length}
            onPageChange={setPageIndex}
            onPageSizeChange={(s) => { setPageSize(s); setPageIndex(0); }}
          />
        </>
      )}

      {/* Dialogs */}
      {dialog?.type === "detail" && (
        <BatchDetailDialog batch={dialog.batch} farmId={farmId} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "create" && (
        <CreateBatchDialog farmId={farmId} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "transfer" && (
        <TransferDialog batch={dialog.batch} farmId={farmId} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "deaths" && (
        <DeathsDialog batch={dialog.batch} farmId={farmId} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "weight" && (
        <WeightDialog batch={dialog.batch} farmId={farmId} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "split" && (
        <SplitDialog batch={dialog.batch} farmId={farmId} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "close" && (
        <CloseDialog batch={dialog.batch} farmId={farmId} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}
