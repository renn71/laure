"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { getBarn } from "@/features/infrastructure/lib/api";
import type { PenRow } from "@/features/infrastructure/types";
import { arrangeBarnPens, saveBarnLayout } from "../lib/api";
import { Switch } from "@/components/ui/switch";
import { resolveLayout } from "../lib/pen-layout";
import type { BarnDoor, BarnLayout } from "../types";

type Pos = { row: number; col: number };
type DoorSide = BarnDoor["side"];

const PEN_TONE: Record<string, string> = {
  empty: "bg-muted/60",
  occupied: "bg-info-soft text-info-soft-foreground",
  maintenance: "bg-warning-soft text-warning-soft-foreground",
};

/** Ordena y limpia el layout para que solo contenga posiciones válidas en la cuadrícula. */
function normalize(l: BarnLayout, rows: number, cols: number): BarnLayout {
  const uniq = (xs: number[], max: number) => [...new Set(xs)].filter((n) => n >= 1 && n <= max).sort((a, b) => a - b);
  return {
    aisleRows: uniq(l.aisleRows, rows - 1),
    aisleCols: uniq(l.aisleCols, cols - 1),
    vestibule: !!l.vestibule,
    doors: l.doors.filter((d) => d.pos >= 1 && d.pos <= (d.side === "N" || d.side === "S" ? cols : rows)),
  };
}

export function BarnLayoutEditor({
  farmId,
  barnId,
  onClose,
}: {
  farmId: string;
  barnId: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { data: barn, isLoading } = useQuery({
    queryKey: ["barn-detail", farmId, barnId],
    queryFn: () => getBarn(farmId, barnId),
  });

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Distribución del galpón {barn ? barn.name ?? barn.code : ""}</DialogTitle>
          <DialogDescription>
            Mueve jaulas (clic en una jaula y luego en su nuevo lugar), marca pasillos entre filas o columnas y define dónde están las puertas.
          </DialogDescription>
        </DialogHeader>
        {isLoading || !barn ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <Editor
            key={barn.id}
            farmId={farmId}
            barnId={barn.id}
            rows={barn.rows}
            cols={barn.cols}
            pens={barn.pens}
            initial={resolveLayout(barn.rows, barn.cols, (barn as { layout?: BarnLayout | null }).layout)}
            onClose={onClose}
            onSaved={() => {
              void qc.invalidateQueries({ queryKey: ["barn-detail", farmId, barnId] });
              void qc.invalidateQueries({ queryKey: ["barns"] });
              void qc.invalidateQueries({ queryKey: ["barn"] });
              void qc.invalidateQueries({ queryKey: ["pens"] });
              void qc.invalidateQueries({ queryKey: ["site-plan-barns", farmId] });
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Editor({
  farmId,
  barnId,
  rows,
  cols,
  pens,
  initial,
  onClose,
  onSaved,
}: {
  farmId: string;
  barnId: string;
  rows: number;
  cols: number;
  pens: PenRow[];
  initial: BarnLayout;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [layout, setLayout] = useState<BarnLayout>(() => normalize(initial, rows, cols));
  const [pos, setPos] = useState<Map<string, Pos>>(() => new Map(pens.map((p) => [p.id, { row: p.row, col: p.col }])));
  const [selected, setSelected] = useState<string | null>(null);

  const penAt = useMemo(() => {
    const m = new Map<string, PenRow>();
    for (const p of pens) {
      const q = pos.get(p.id);
      if (q) m.set(`${q.row}:${q.col}`, p);
    }
    return m;
  }, [pens, pos]);

  const moves = pens.filter((p) => {
    const q = pos.get(p.id)!;
    return q.row !== p.row || q.col !== p.col;
  });
  const layoutChanged = JSON.stringify(layout) !== JSON.stringify(normalize(initial, rows, cols));
  const dirty = moves.length > 0 || layoutChanged;

  function clickCell(row: number, col: number) {
    const here = penAt.get(`${row}:${col}`) ?? null;
    if (!selected) {
      if (here) setSelected(here.id);
      return;
    }
    if (here?.id === selected) {
      setSelected(null);
      return;
    }
    const from = pos.get(selected)!;
    const next = new Map(pos);
    next.set(selected, { row, col });
    if (here) next.set(here.id, from); // intercambio
    setPos(next);
    setSelected(null);
  }

  const toggle = (arr: number[], n: number) => (arr.includes(n) ? arr.filter((x) => x !== n) : [...arr, n]);

  function cycleDoor(side: DoorSide, p: number) {
    setLayout((l) => {
      const cur = l.doors.find((d) => d.side === side && d.pos === p);
      const rest = l.doors.filter((d) => !(d.side === side && d.pos === p));
      if (!cur) return { ...l, doors: [...rest, { side, pos: p, kind: "ENTRANCE" }] };
      if (cur.kind === "ENTRANCE") return { ...l, doors: [...rest, { side, pos: p, kind: "EXIT" }] };
      return { ...l, doors: rest };
    });
  }

  const save = useMutation({
    mutationFn: async () => {
      if (moves.length > 0) {
        await arrangeBarnPens(
          farmId,
          barnId,
          moves.map((p) => ({ penId: p.id, ...pos.get(p.id)! })),
        );
      }
      const clean = normalize(layout, rows, cols);
      await saveBarnLayout(farmId, barnId, clean);
    },
    onSuccess: () => {
      toast.success("Distribución guardada");
      onSaved();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Tracks: [puerta O][encabezado fila][col1][pasillo][col2]…[puerta E]
  const colTrack = (c: number) => 3 + (c - 1) * 2;
  const rowTrack = (r: number) => 3 + (r - 1) * 2;
  const colTemplate = [
    "18px",
    "22px",
    ...Array.from({ length: cols }, (_, i) => {
      const c = i + 1;
      const strip = c < cols ? [layout.aisleCols.includes(c) ? "20px" : "8px"] : [];
      return ["minmax(56px,1fr)", ...strip];
    }).flat(),
    "18px",
  ].join(" ");
  const rowTemplate = [
    "18px",
    "18px",
    ...Array.from({ length: rows }, (_, i) => {
      const r = i + 1;
      const strip = r < rows ? [layout.aisleRows.includes(r) ? "20px" : "8px"] : [];
      return ["minmax(44px,auto)", ...strip];
    }).flat(),
    "18px",
  ].join(" ");

  const doorBtn = (side: DoorSide, p: number, style: React.CSSProperties) => {
    const d = layout.doors.find((x) => x.side === side && x.pos === p);
    return (
      <button
        key={`${side}${p}`}
        type="button"
        onClick={() => cycleDoor(side, p)}
        title={d ? (d.kind === "ENTRANCE" ? "Entrada (clic: pasar a salida)" : "Salida (clic: quitar)") : "Clic para marcar una puerta"}
        className={cn(
          "cursor-pointer rounded-sm border border-transparent text-[10px] font-semibold transition-colors",
          d ? (d.kind === "ENTRANCE" ? "bg-success-soft text-success-soft-foreground" : "bg-danger-soft text-danger-soft-foreground") : "text-transparent hover:border-dashed hover:border-border hover:text-muted-foreground",
        )}
        style={style}
      >
        {d ? (d.kind === "ENTRANCE" ? "E" : "S") : "+"}
      </button>
    );
  };

  return (
    <>
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
        <span>
          Antesala sanitaria
          <span className="block text-xs text-muted-foreground">Cuarto de cambio de ropa y botas junto a la entrada (opcional).</span>
        </span>
        <Switch checked={!!layout.vestibule} onCheckedChange={(v) => setLayout((l) => ({ ...l, vestibule: v }))} />
      </label>
      <div className="overflow-auto rounded-lg border bg-muted/20 p-3">
        <div className="mx-auto grid w-fit min-w-full gap-0" style={{ gridTemplateColumns: colTemplate, gridTemplateRows: rowTemplate }}>
          {/* Encabezados de columna */}
          {Array.from({ length: cols }, (_, i) => (
            <div key={`ch${i}`} className="flex items-center justify-center text-[10px] font-medium text-muted-foreground" style={{ gridRow: 2, gridColumn: colTrack(i + 1) }}>
              C{i + 1}
            </div>
          ))}
          {/* Encabezados de fila */}
          {Array.from({ length: rows }, (_, i) => (
            <div key={`rh${i}`} className="flex items-center justify-center text-[10px] font-medium text-muted-foreground" style={{ gridColumn: 2, gridRow: rowTrack(i + 1) }}>
              F{i + 1}
            </div>
          ))}

          {/* Puertas */}
          {Array.from({ length: cols }, (_, i) => doorBtn("N", i + 1, { gridRow: 1, gridColumn: colTrack(i + 1) }))}
          {Array.from({ length: cols }, (_, i) => doorBtn("S", i + 1, { gridRow: 2 * rows + 2, gridColumn: colTrack(i + 1) }))}
          {Array.from({ length: rows }, (_, i) => doorBtn("W", i + 1, { gridColumn: 1, gridRow: rowTrack(i + 1) }))}
          {Array.from({ length: rows }, (_, i) => doorBtn("E", i + 1, { gridColumn: 2 * cols + 2, gridRow: rowTrack(i + 1) }))}

          {/* Pasillos */}
          {Array.from({ length: rows - 1 }, (_, i) => {
            const r = i + 1;
            const on = layout.aisleRows.includes(r);
            return (
              <button
                key={`ar${r}`}
                type="button"
                title={on ? "Quitar pasillo" : "Marcar pasillo entre estas filas"}
                onClick={() => setLayout((l) => ({ ...l, aisleRows: toggle(l.aisleRows, r) }))}
                className={cn("cursor-pointer text-[9px] uppercase tracking-widest transition-colors", on ? "border-y border-dashed border-muted-foreground/40 text-muted-foreground" : "text-transparent hover:bg-accent")}
                style={{ gridRow: rowTrack(r) + 1, gridColumn: `${colTrack(1)} / ${colTrack(cols) + 1}` }}
              >
                {on ? "Pasillo" : "."}
              </button>
            );
          })}
          {Array.from({ length: cols - 1 }, (_, i) => {
            const c = i + 1;
            const on = layout.aisleCols.includes(c);
            return (
              <button
                key={`ac${c}`}
                type="button"
                title={on ? "Quitar pasillo" : "Marcar pasillo entre estas columnas"}
                onClick={() => setLayout((l) => ({ ...l, aisleCols: toggle(l.aisleCols, c) }))}
                className={cn("cursor-pointer transition-colors", on ? "border-x border-dashed border-muted-foreground/40" : "hover:bg-accent")}
                style={{ gridColumn: colTrack(c) + 1, gridRow: `${rowTrack(1)} / ${rowTrack(rows) + 1}` }}
              />
            );
          })}

          {/* Jaulas / huecos */}
          {Array.from({ length: rows }, (_, ri) =>
            Array.from({ length: cols }, (_, ci) => {
              const r = ri + 1;
              const c = ci + 1;
              const pen = penAt.get(`${r}:${c}`);
              const moved = pen ? moves.some((m) => m.id === pen.id) : false;
              const isSel = pen?.id === selected;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => clickCell(r, c)}
                  className={cn(
                    "m-0.5 flex cursor-pointer flex-col items-center justify-center rounded-md border px-1 py-1.5 text-center transition-colors",
                    pen ? PEN_TONE[pen.status] ?? "bg-muted/60" : "border-dashed bg-transparent text-muted-foreground",
                    isSel && "ring-2 ring-primary-strong",
                    selected && !isSel && "hover:ring-2 hover:ring-primary-strong/40",
                    moved && "border-primary-strong",
                  )}
                  style={{ gridRow: rowTrack(r), gridColumn: colTrack(c) }}
                >
                  {pen ? (
                    <>
                      <span className="text-[11px] font-semibold tabular-nums leading-tight">{pen.code}</span>
                      <span className="text-[10px] opacity-70">F{r}·C{c}</span>
                    </>
                  ) : (
                    <span className="text-[10px]">vacío</span>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-success-soft align-middle ring-1 ring-border" />E = entrada</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-danger-soft align-middle ring-1 ring-border" />S = salida</span>
        <span>Las franjas finas entre jaulas marcan pasillos; los bordes, puertas.</span>
        <span className="ml-auto">El código de la jaula no cambia al moverla.</span>
      </div>

      <DialogFooter>
        <span className="mr-auto self-center text-xs text-muted-foreground">
          {moves.length > 0 ? `${moves.length} jaula${moves.length !== 1 ? "s" : ""} movida${moves.length !== 1 ? "s" : ""}` : "Sin cambios de posición"}
        </span>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="button" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>Guardar distribución</Button>
      </DialogFooter>
    </>
  );
}
