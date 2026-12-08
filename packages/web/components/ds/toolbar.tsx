"use client";

import * as React from "react";
import { LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Barra de herramientas sobre listados: búsqueda, filtros, vista. */
export function Toolbar({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex items-center gap-2", className)}>{children}</div>;
}

export function SearchField({
  value,
  onChange,
  placeholder = "Buscar…",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative min-w-0 flex-1 sm:max-w-xs", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className="pl-8" />
      {value && (
        <button
          type="button"
          aria-label="Borrar búsqueda"
          onClick={() => onChange("")}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/** Botón "Filtros" con contador de filtros activos. */
export function FilterButton({ count = 0, onClick }: { count?: number; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" onClick={onClick} className="shrink-0 px-2.5 sm:px-3" aria-label="Filtros">
      <SlidersHorizontal className="size-3.5" />
      <span className="hidden sm:inline">Filtros</span>
      {count > 0 && (
        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
          {count}
        </span>
      )}
    </Button>
  );
}

export function ClearFiltersButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" onClick={onClick} className="hidden shrink-0 sm:inline-flex">
      <X className="size-3.5" />
      Limpiar
    </Button>
  );
}

export type ViewMode = "table" | "grid";

export function ViewToggle({ value, onChange }: { value: ViewMode; onChange: (v: ViewMode) => void }) {
  const item = (mode: ViewMode, title: string, Icon: typeof List) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      title={title}
      aria-label={title}
      className={cn("size-7", value === mode && "bg-accent text-foreground")}
      onClick={() => onChange(mode)}
    >
      <Icon className="size-3.5" />
    </Button>
  );
  return (
    <div className="hidden items-center gap-0.5 rounded-md border p-0.5 md:flex">
      {item("table", "Vista tabla", List)}
      {item("grid", "Vista grilla", LayoutGrid)}
    </div>
  );
}
