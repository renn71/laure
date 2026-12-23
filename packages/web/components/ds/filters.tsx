"use client";

import * as React from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PaginationControls } from "@/components/ui/data-table-helpers";
import { cn } from "@/lib/utils";

/**
 * Filtros de los listados. Regla de uso, siempre dentro de `Toolbar` y en este orden:
 * `SearchField`, uno o dos `FilterSelect` / `DateRangeFilter` / `SegmentedFilter`, `FilterButton` si hay más
 * opciones (abre `FilterDrawer`) y `ClearFiltersButton` cuando hay algo aplicado. Se aplican al elegir, sin botón.
 */

const ALL = "__all__";

/** Un solo valor de una lista corta; vacío ("") = sin filtrar. */
export function FilterSelect<T extends string>({
  value,
  onChange,
  options,
  allLabel,
  className,
}: {
  value: T | "";
  onChange: (v: T | "") => void;
  options: readonly { value: T; label: string }[];
  /** Texto cuando no filtra, p. ej. "Todos los tipos". También nombra el control. */
  allLabel: string;
  className?: string;
}) {
  return (
    <Select value={value || ALL} onValueChange={(v) => onChange(v === ALL ? "" : (v as T))}>
      <SelectTrigger aria-label={allLabel} className={cn("w-auto min-w-36 max-w-56 shrink-0", value && "border-primary/50 bg-primary/5", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Pocas opciones de estado, siempre visibles. */
export function SegmentedFilter<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly { value: T; label: string; count?: number }[];
  /** Qué se filtra, para lectores de pantalla. */
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full shrink-0 gap-0.5 overflow-x-auto rounded-md border p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex h-7 shrink-0 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors",
            value === o.value ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
          {!!o.count && <span className="rounded-full bg-muted px-1.5 text-[10px] tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const show = (k: string) => k.split("-").reverse().join("/");

function presets(): { label: string; from: string; to: string }[] {
  const now = new Date();
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const today = key(now);
  return [
    { label: "Hoy", from: today, to: today },
    { label: "Últimos 7 días", from: key(new Date(y, m, d - 6)), to: today },
    { label: "Últimos 30 días", from: key(new Date(y, m, d - 29)), to: today },
    { label: "Este mes", from: key(new Date(y, m, 1)), to: today },
    { label: "Mes pasado", from: key(new Date(y, m - 1, 1)), to: key(new Date(y, m, 0)) },
    { label: "Este año", from: key(new Date(y, 0, 1)), to: today },
  ];
}

/** Periodo con atajos. Fechas en `YYYY-MM-DD`; vacío = sin límite (solo si `optional`). */
export function DateRangeFilter({
  from,
  to,
  onChange,
  optional = false,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  optional?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  const list = presets();
  const preset = list.find((p) => p.from === from && p.to === to);
  const label = preset?.label
    ?? (from && to ? (from === to ? show(from) : `${show(from)} – ${show(to)}`) : from ? `Desde ${show(from)}` : to ? `Hasta ${show(to)}` : "Cualquier fecha");

  // Si una fecha cruza a la otra, se arrastra: nunca queda un periodo al revés.
  const setFrom = (v: string) => { if (v || optional) onChange(v, v && to && v > to ? v : to); };
  const setTo = (v: string) => { if (v || optional) onChange(v && from && v < from ? v : from, v); };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={`Periodo: ${label}`}
          className={cn("shrink-0 font-normal", optional && (from || to) && "border-primary/50 bg-primary/5")}
        >
          <CalendarDays className="size-3.5 text-muted-foreground" />
          <span className="tabular-nums">{label}</span>
          <ChevronDown className="size-3.5 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-3 p-3">
        <div className="grid grid-cols-2 gap-1">
          {[...(optional ? [{ label: "Cualquier fecha", from: "", to: "" }] : []), ...list].map((p) => {
            const active = p.from === from && p.to === to;
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={active}
                onClick={() => { onChange(p.from, p.to); setOpen(false); }}
                className={cn("rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors", active ? "bg-accent font-medium" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground")}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="space-y-2 border-t pt-3">
          <div className="flex items-center gap-2">
            <Label htmlFor={`${id}-from`} className="w-12 text-xs text-muted-foreground">Desde</Label>
            <Input id={`${id}-from`} type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="flex-1" />
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor={`${id}-to`} className="w-12 text-xs text-muted-foreground">Hasta</Label>
            <Input id={`${id}-to`} type="date" value={to} onChange={(e) => setTo(e.target.value)} className="flex-1" />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** ¿La fecha ISO cae en el periodo (días locales)? Límites vacíos no cortan. */
export function inDateRange(iso: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  const day = key(new Date(iso));
  return (!from || day >= from) && (!to || day <= to);
}

/** Paginación simple para tablas sin TanStack: `rows` ya recortadas y el control para poner debajo. */
export function usePagedRows<T>(rows: T[], initialSize = 20): { pageRows: T[]; pager: React.ReactNode } {
  const [page, setPage] = React.useState(0);
  const [size, setSize] = React.useState(initialSize);
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  // Al filtrar puede quedar una página que ya no existe: se muestra la última.
  const current = Math.min(page, pageCount - 1);
  const pager = rows.length > initialSize ? (
    <PaginationControls
      pageIndex={current}
      pageSize={size}
      pageCount={pageCount}
      filteredCount={rows.length}
      onPageChange={setPage}
      onPageSizeChange={(s) => { setSize(s); setPage(0); }}
    />
  ) : null;
  return { pageRows: rows.slice(current * size, (current + 1) * size), pager };
}
