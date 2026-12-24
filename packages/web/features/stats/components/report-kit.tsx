"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
  type ColumnDef, type PaginationState, type SortingState,
} from "@tanstack/react-table";
import { Check, CircleAlert, type LucideIcon } from "lucide-react";

import { Panel, SearchField, Toolbar } from "@/components/ds";
import { Button } from "@/components/ui/button";
import { EmptyState, PaginationControls } from "@/components/ui/data-table-helpers";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableHeader } from "@/components/ui/sortable-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { matchesSearch } from "@/lib/search";
import { cn } from "@/lib/utils";

/** Piezas comunes de Reportes: todas las pestañas se arman con esto para que se lean igual. */

const NUM = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 1, useGrouping: "always" } as Intl.NumberFormatOptions);
const BOB = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" } as Intl.NumberFormatOptions);

/** Número para leer: "1.284,5"; "—" cuando no hay dato. */
export const num = (v: number | null | undefined, suffix = "") => (v == null || !Number.isFinite(v) ? "—" : `${NUM.format(v)}${suffix}`);
/** Monto con el signo delante: "Bs 1.284,50" / "−Bs 90,00". */
export const bob = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : `${v < 0 ? "−" : ""}Bs ${BOB.format(Math.abs(v))}`);
/** Sin centavos, para cifras grandes y gráficos. */
export const bobShort = (v: number) => `${v < 0 ? "−" : ""}Bs ${NUM.format(Math.round(Math.abs(v)))}`;

/** Indicador con meta: la barra muestra el valor y la rayita, la meta. */
export function GoalTile({ label, value, suffix = "", goal, lowerIsBetter }: {
  label: string; value: number | null; suffix?: string; goal: number; lowerIsBetter?: boolean;
}) {
  const met = value == null ? null : lowerIsBetter ? value <= goal : value >= goal;
  const scale = Math.max(value ?? 0, goal, 0.1) * 1.15;
  const Icon = met ? Check : CircleAlert;
  return (
    <div className="flex flex-col rounded-lg border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1.5 font-brand text-2xl font-semibold leading-none tracking-tight">{num(value, suffix)}</p>
      <div className="relative mt-4 h-2 rounded-full bg-muted" aria-hidden>
        {value != null && (
          <div className={cn("h-full rounded-full", met ? "bg-(--viz-1)" : "bg-(--viz-2)")} style={{ width: `${(Math.max(0, value) / scale) * 100}%` }} />
        )}
        <div className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground ring-2 ring-card" style={{ left: `${(goal / scale) * 100}%` }} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
        <span className="text-muted-foreground">Meta: {lowerIsBetter ? "hasta" : "desde"} {num(goal, suffix)}</span>
        {met != null && (
          <span className={cn("inline-flex items-center gap-1 font-medium", met ? "text-success-soft-foreground" : "text-warning-soft-foreground")}>
            <Icon className="size-3.5" /> {met ? "En meta" : "Fuera de meta"}
          </span>
        )}
      </div>
    </div>
  );
}

/** Cifras de apoyo en una sola tarjeta, separadas por líneas: pesan menos que las metas. */
export function FactRow({ items }: { items: { label: string; value: string; hint?: string; tone?: "danger" }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col bg-card p-4 max-sm:last:odd:col-span-2">
          <dt className="text-xs text-muted-foreground">{i.label}</dt>
          <dd className={cn("mt-1.5 font-brand text-xl font-semibold leading-none tracking-tight", i.tone === "danger" && "text-destructive")}>{i.value}</dd>
          {i.hint && <dd className="mt-1.5 text-xs text-muted-foreground">{i.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

export type Bar = { key: string; label: string; value: number; display: string; detail?: string };

/** Barras horizontales ordenadas. Los valores negativos salen hacia la izquierda del cero. */
export function BarList({ bars, max }: { bars: Bar[]; max?: number }) {
  const top = Math.max(max ?? 0, ...bars.map((b) => b.value), 0);
  const bottom = Math.min(0, ...bars.map((b) => b.value));
  const range = top - bottom || 1;
  const zero = (-bottom / range) * 100;
  return (
    <ul className="space-y-1">
      {bars.map((b) => {
        const row = (
          <li tabIndex={b.detail ? 0 : undefined} className="grid grid-cols-[minmax(5rem,11rem)_1fr_auto] max-sm:grid-cols-[7rem_1fr_auto] items-center gap-3 rounded-md px-1.5 py-1.5 text-[13px] outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted">
            <span className="leading-tight [overflow-wrap:anywhere] sm:truncate" title={b.label}>{b.label}</span>
            <span className="relative h-3" aria-hidden>
              {bottom < 0 && <span className="absolute -inset-y-1.5 w-px bg-border" style={{ left: `${zero}%` }} />}
              <span
                className={cn("absolute inset-y-0 min-w-0.5", b.value < 0 ? "rounded-l bg-destructive" : "rounded-r bg-(--viz-1)")}
                style={b.value < 0 ? { right: `${100 - zero}%`, width: `${(-b.value / range) * 100}%` } : { left: `${zero}%`, width: `${(b.value / range) * 100}%` }}
              />
            </span>
            <span className="min-w-14 text-right font-medium tabular-nums">{b.display}</span>
          </li>
        );
        return b.detail ? (
          <Tooltip key={b.key}><TooltipTrigger asChild>{row}</TooltipTrigger><TooltipContent>{b.label}: {b.detail}</TooltipContent></Tooltip>
        ) : <Fragment key={b.key}>{row}</Fragment>;
      })}
    </ul>
  );
}

/** Columnas en el tiempo, con el valor encima de cada una. */
export function TimeColumns({ points, unit }: { points: { key: string; label: string; value: number; title: string }[]; unit: string }) {
  const top = Math.max(1, ...points.map((p) => p.value));
  return (
    <div className="flex h-44 items-stretch gap-1 border-b sm:gap-2" role="list">
      {points.map((p, i) => (
        <Tooltip key={p.key}>
          <TooltipTrigger asChild>
            <div role="listitem" tabIndex={0} aria-label={`${p.title}: ${p.value} ${unit}`} className="group relative flex min-w-0 flex-1 flex-col items-center justify-end outline-none">
              <span className="mb-1 text-[11px] font-medium tabular-nums">{p.value || ""}</span>
              <span className="w-full max-w-6 rounded-t bg-(--viz-1) transition-opacity group-hover:opacity-80 group-focus-visible:opacity-80" style={{ height: `${(p.value / top) * 78}%` }} />
              <span className={cn("absolute top-full whitespace-nowrap pt-1.5 text-[11px] text-muted-foreground", points.length > 7 && i % 2 === 1 && "max-lg:hidden")}>{p.label}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>{p.title}: {p.value} {unit}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

export type ReportColumn<T> = {
  key: string;
  title: string;
  /** Valor para ordenar y buscar; también lo que se muestra si no hay `cell`. */
  value: (row: T) => string | number | null;
  cell?: (row: T) => ReactNode;
  /** Texto a la izquierda; los números van a la derecha. */
  text?: boolean;
};

/** Tabla de detalle: buscador, orden por columna y páginas, igual en todos los reportes. */
export function ReportTable<T>({ title, description, rows, columns, rowKey, searchBy, searchPlaceholder, dim, filters, defaultSort }: {
  title: string;
  description?: string;
  rows: T[];
  columns: ReportColumn<T>[];
  rowKey: (row: T, i: number) => string;
  searchBy: (row: T) => (string | null | undefined)[];
  searchPlaceholder: string;
  /** Fila apagada (animal que ya no está). */
  dim?: (row: T) => boolean;
  filters?: ReactNode;
  defaultSort?: { id: string; desc: boolean };
}) {
  const [sorting, setSorting] = useState<SortingState>(defaultSort ? [defaultSort] : []);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [search, setSearch] = useState("");
  const data = useMemo(() => (search.trim() ? rows.filter((r) => matchesSearch(search, ...searchBy(r))) : rows), [rows, search, searchBy]);
  const defs = useMemo<ColumnDef<T>[]>(() => columns.map((c) => ({
    id: c.key,
    accessorFn: (r) => c.value(r) ?? undefined,
    sortUndefined: "last",
    header: ({ column }) => <SortableHeader column={column} title={c.title} className={c.text ? undefined : "-mr-2 ml-0 flex-row-reverse"} />,
    cell: ({ row }) => (c.cell ? c.cell(row.original) : c.value(row.original) ?? "—"),
  })), [columns]);
  const pageCount = Math.max(1, Math.ceil(data.length / pagination.pageSize));
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data, columns: defs,
    // Si el filtro dejó menos páginas, se muestra la última que exista.
    state: { sorting, pagination: { ...pagination, pageIndex: Math.min(pagination.pageIndex, pageCount - 1) } },
    onSortingChange: (s) => { setSorting(s); setPagination((p) => ({ ...p, pageIndex: 0 })); },
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  });
  const right = (id: string) => !columns.find((c) => c.key === id)?.text;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        <Toolbar className="max-sm:w-full">
          <SearchField value={search} onChange={(v) => { setSearch(v); setPagination((p) => ({ ...p, pageIndex: 0 })); }} placeholder={searchPlaceholder} className="sm:w-60 sm:flex-none" />
          {filters}
        </Toolbar>
      </div>
      {data.length === 0 ? (
        <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">Nada coincide con tu búsqueda.</p>
      ) : (
        <Table className="min-w-[720px] [&_td]:whitespace-nowrap">
          <TableHeader>
            {table.getHeaderGroups().map((g) => (
              <TableRow key={g.id}>{g.headers.map((h) => (
                <TableHead key={h.id} className={cn(right(h.column.id) && "text-right")} aria-sort={h.column.getIsSorted() ? (h.column.getIsSorted() === "asc" ? "ascending" : "descending") : undefined}>
                  {flexRender(h.column.columnDef.header, h.getContext())}
                </TableHead>
              ))}</TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((r) => (
              <TableRow key={rowKey(r.original, r.index)} className={cn(dim?.(r.original) && "text-muted-foreground")}>
                {r.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className={cn(right(cell.column.id) && "text-right tabular-nums")}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {data.length > 10 && (
        <PaginationControls
          pageIndex={Math.min(pagination.pageIndex, pageCount - 1)} pageSize={pagination.pageSize} pageCount={pageCount} filteredCount={data.length}
          onPageChange={(pageIndex) => setPagination((p) => ({ ...p, pageIndex }))}
          onPageSizeChange={(pageSize) => setPagination({ pageIndex: 0, pageSize })}
        />
      )}
    </section>
  );
}

/** Cargando, error o vacío, con el mismo aspecto en todas las pestañas. */
export function ReportState({ loading, error, onRetry, icon, title, description }: {
  loading?: boolean; error?: unknown; onRetry?: () => void; icon: LucideIcon; title: string; description: string;
}) {
  if (error) {
    return (
      <Panel className="flex flex-col items-center gap-3 py-12 text-center">
        <p className="text-sm">No se pudo cargar este reporte.</p>
        <Button variant="outline" size="sm" onClick={onRetry}>Reintentar</Button>
      </Panel>
    );
  }
  if (loading) {
    return (
      <div className="space-y-4" aria-label="Cargando reporte">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }
  return <EmptyState icon={icon} title={title} description={description} hasFilters={false} onClear={() => undefined} />;
}
