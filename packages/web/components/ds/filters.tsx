"use client";

import * as React from "react";
import { Trigger as SelectPrimitiveTrigger } from "@radix-ui/react-select";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem } from "@/components/ui/select";
import { PaginationControls } from "@/components/ui/data-table-helpers";
import { cn } from "@/lib/utils";
import { ClearFiltersButton } from "./toolbar";

/**
 * Filtros de los listados. Dentro de `Toolbar`, después de `SearchField`, va un `FilterBar` con los filtros:
 * `FilterSelect` (un valor), `FilterMultiSelect` (varios) y `DateRangeFilter`. Todos muestran "Nombre: valor" con
 * `FilterTrigger`. Se aplican al elegir, sin botón. En celular la barra los junta en una hoja.
 */

/** Dentro de la hoja de celular los filtros ocupan todo el ancho. */
const InSheet = React.createContext(false);

/** Botón "Nombre: valor" de todos los filtros. Si no entra, se recorta el valor y nunca el nombre. */
export const FilterTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<"button"> & {
    label: string;
    /** El filtro está aplicado. */
    active?: boolean;
  }
>(({ label, active = false, className, children, ...props }, ref) => {
  const id = React.useId();
  const inSheet = React.useContext(InSheet);
  return (
    <button
      ref={ref}
      type="button"
      // El nombre accesible incluye el valor: "Estado: Activo".
      aria-labelledby={`${id}-label ${id}-value`}
      {...props}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-transparent px-3 text-[13px] transition-colors hover:bg-accent/60 focus:outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50",
        inSheet ? "h-11 w-full" : "w-auto max-w-72 shrink-0",
        active && "border-primary-strong/50 bg-primary/20 hover:bg-primary/30 dark:bg-primary/15 dark:hover:bg-primary/20",
        className,
      )}
    >
      <span id={`${id}-label`} className="shrink-0 whitespace-nowrap text-muted-foreground">{label}:</span>
      <span id={`${id}-value`} className="min-w-0 truncate font-medium text-foreground">{children}</span>
      <ChevronDown className="ml-auto size-3.5 shrink-0 opacity-50" aria-hidden />
    </button>
  );
});
FilterTrigger.displayName = "FilterTrigger";

/** Filtros de una pantalla: en escritorio sueltos en la barra; en celular, tras el botón "Filtros". */
export function FilterBar({
  count,
  canClear = count > 0,
  onClear,
  children,
}: {
  /** Cuántos filtros están aplicados (sin contar la búsqueda ni el período). */
  count: number;
  /** Muestra "Limpiar". Pasarlo cuando `onClear` también borra la búsqueda. */
  canClear?: boolean;
  onClear: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <div className="hidden md:contents">{children}</div>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={count > 0 ? `Filtros, ${count} aplicado${count === 1 ? "" : "s"}` : "Filtros"}
        className={cn("shrink-0 px-3 md:hidden", count > 0 && "border-primary-strong/50 bg-primary/20 dark:bg-primary/15")}
      >
        <SlidersHorizontal className="size-3.5" />
        Filtros
        {count > 0 && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">{count}</span>
        )}
      </Button>
      {canClear && <ClearFiltersButton onClick={onClear} />}
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Filtros</DrawerTitle>
            <DrawerDescription className="sr-only">Los cambios se aplican al elegir.</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-2 overflow-y-auto px-4 py-1">
            <InSheet.Provider value={true}>{children}</InSheet.Provider>
          </div>
          <DrawerFooter className="flex-row">
            {canClear && <Button type="button" variant="outline" size="lg" className="flex-1" onClick={onClear}>Limpiar</Button>}
            <DrawerClose asChild><Button type="button" size="lg" className="flex-1">Listo</Button></DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}

// Radix no admite "" como valor de una opción. No sale de este archivo: hacia afuera "sin filtro" es "".
const ALL = "__all__";

export type FilterOption<T extends string = string> = {
  value: T;
  label: string;
  /** Cuántos hay; se ve en la lista. */
  count?: number;
};

/** Un solo valor de una lista; vacío ("") = sin filtrar. */
export function FilterSelect<T extends string>({
  label,
  allLabel,
  value,
  onChange,
  options,
  defaultValue = "",
  className,
}: {
  /** Nombre corto y en singular: "Estado", "Categoría". */
  label: string;
  /** Opción que no filtra: "Todos" o "Todas". Sin ella el filtro siempre tiene valor y nunca se marca como aplicado. */
  allLabel?: string;
  value: T | "";
  onChange: (v: T | "") => void;
  options: readonly FilterOption<T>[];
  /** Valor con el que abre la pantalla: mientras no cambie, no cuenta como filtro aplicado. */
  defaultValue?: T | "";
  className?: string;
}) {
  // "…" mientras cargan las opciones de un valor que ya vino elegido (p. ej. por la URL).
  const current = value ? options.find((o) => o.value === value)?.label ?? "…" : allLabel ?? "Elegir…";
  return (
    <Select value={value || (allLabel ? ALL : "")} onValueChange={(v) => onChange(v === ALL ? "" : (v as T))}>
      <SelectPrimitiveTrigger asChild>
        <FilterTrigger label={label} active={!!allLabel && value !== defaultValue} className={className}>
          {current}
        </FilterTrigger>
      </SelectPrimitiveTrigger>
      <SelectContent className="max-w-[min(24rem,calc(100vw-2rem))]">
        {allLabel && <SelectItem value={ALL}>{allLabel}</SelectItem>}
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
            {!!o.count && <span className="ml-1.5 text-muted-foreground tabular-nums">({o.count})</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Varios valores a la vez; lista vacía = sin filtrar. */
export function FilterMultiSelect<T extends string>({
  label,
  allLabel,
  selected,
  onChange,
  options,
  labels,
  className,
}: {
  label: string;
  allLabel: string;
  selected: T[];
  onChange: (next: T[]) => void;
  options: readonly T[];
  labels: Record<T, string>;
  className?: string;
}) {
  // En el orden de la lista, no en el que se marcaron.
  const value = options.filter((o) => selected.includes(o)).map((o) => labels[o]).join(", ");
  const toggle = (o: T) => onChange(selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o]);
  // Sigue abierto al marcar, para elegir varios seguidos.
  const keepOpen = (e: Event) => e.preventDefault();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <FilterTrigger label={label} active={selected.length > 0} className={className}>{value || allLabel}</FilterTrigger>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-(--radix-dropdown-menu-content-available-height) min-w-(--radix-dropdown-menu-trigger-width) overflow-y-auto rounded-md">
        <DropdownMenuCheckboxItem className="text-[13px]" checked={selected.length === 0} onCheckedChange={() => onChange([])} onSelect={keepOpen}>
          {allLabel}
        </DropdownMenuCheckboxItem>
        {options.map((o) => (
          <DropdownMenuCheckboxItem key={o} className="text-[13px]" checked={selected.includes(o)} onCheckedChange={() => toggle(o)} onSelect={keepOpen}>
            {labels[o]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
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

/**
 * Rango de fechas con atajos, en `YYYY-MM-DD`. Sin `optional` siempre hay un rango y se llama "Período"; con
 * `optional` puede quedar vacío (sin límite) y se llama "Fecha".
 */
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
  const value = preset?.label
    ?? (from && to ? (from === to ? show(from) : `${show(from)} – ${show(to)}`) : from ? `Desde ${show(from)}` : to ? `Hasta ${show(to)}` : "Todas");

  // Si una fecha cruza a la otra, se arrastra: nunca queda un periodo al revés.
  const setFrom = (v: string) => { if (v || optional) onChange(v, v && to && v > to ? v : to); };
  const setTo = (v: string) => { if (v || optional) onChange(v && from && v < from ? v : from, v); };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <FilterTrigger label={optional ? "Fecha" : "Período"} active={optional && !!(from || to)} className="tabular-nums">{value}</FilterTrigger>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-3 p-3">
        <div className="grid grid-cols-2 gap-1">
          {[...(optional ? [{ label: "Todas", from: "", to: "" }] : []), ...list].map((p) => {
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
