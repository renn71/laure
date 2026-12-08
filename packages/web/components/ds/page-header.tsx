"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Cuando una vista se muestra dentro de otra que ya tiene título y pestañas (p. ej. Configuración),
 * su PageHeader omite título y descripción y conserva solo las acciones.
 */
const EmbeddedHeaderContext = React.createContext(false);

export function EmbeddedHeaders({ children }: { children: React.ReactNode }) {
  return <EmbeddedHeaderContext.Provider value>{children}</EmbeddedHeaderContext.Provider>;
}

/** Encabezado de página: título + descripción a la izquierda, acciones a la derecha. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  const embedded = React.useContext(EmbeddedHeaderContext);
  if (embedded) {
    return actions ? <div className={cn("flex items-center justify-end gap-2", className)}>{actions}</div> : null;
  }
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Contenedor vertical estándar de una página. */
export function Page({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex flex-col gap-4", className)}>{children}</div>;
}

/** Título de sección dentro de una página (más discreto que PageHeader). */
export function SectionHeading({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
