import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { TONE_CLASS, TONE_TEXT, type Tone } from "./tones";

/** Contenedor con borde para tablas y listas. Único estilo de "caja" de datos. */
export function DataSurface({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("overflow-hidden rounded-lg border", className)} {...props} />;
}

/** Lista compacta con separadores (versión móvil de una tabla). */
export function MobileList({ className, ...props }: React.HTMLAttributes<HTMLUListElement>) {
  return <ul className={cn("divide-y rounded-lg border md:hidden", className)} {...props} />;
}

/** Tarjeta de contenido: borde fino, padding contenido. */
export function Panel({
  title,
  description,
  actions,
  className,
  children,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-lg border bg-card p-4", className)}>
      {(title || actions) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/** Tarjeta KPI: etiqueta pequeña + cifra. */
export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  /** Tiñe el icono (en una pastilla suave) y la cifra; sin tono queda neutro. */
  tone?: Tone;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 rounded-lg border bg-card p-3.5", className)}>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn("mt-1 font-brand text-xl font-semibold leading-none tabular-nums", tone && TONE_TEXT[tone])}>{value}</p>
        {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {Icon && (
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", TONE_CLASS[tone ?? "neutral"])}>
          <Icon className="size-4" />
        </span>
      )}
    </div>
  );
}

export function StatGrid({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4", className)} {...props} />;
}

/** Lista de pares etiqueta/valor (tarjetas y detalles). */
export function KeyValue({ items, className }: { items: Array<[React.ReactNode, React.ReactNode]>; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-x-3 gap-y-1 text-xs", className)}>
      {items.map(([k, v], i) => (
        <React.Fragment key={i}>
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="truncate text-right tabular-nums">{v ?? "—"}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
