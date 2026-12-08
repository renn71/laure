"use client";

import { Inbox, type LucideIcon } from "lucide-react";
import { EmptyState, TableSkeleton } from "@/components/ui/data-table-helpers";

/**
 * Estado vacío sin filtros: el caso común de las pantallas de finanzas,
 * tareas y plataforma, donde no hay búsqueda que limpiar.
 */
export function SimpleEmpty({
  title,
  description,
  icon = Inbox,
  action,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}) {
  return (
    <EmptyState
      icon={icon}
      title={title}
      description={description}
      hasFilters={false}
      onClear={() => {}}
      action={action}
    />
  );
}

/** Esqueleto de tabla con número de columnas por defecto. */
export function LoadingTable({ cols = 6, rows = 5 }: { cols?: number; rows?: number }) {
  return <TableSkeleton cols={cols} rows={rows} />;
}
