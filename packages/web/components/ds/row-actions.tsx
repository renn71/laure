"use client";

import * as React from "react";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAccess } from "@/features/access/hooks/use-access";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";

export type RowAction = {
  label: string;
  icon: React.ReactNode;
  onSelect?: () => void;
  /** Navega en vez de ejecutar; con `external` abre otra pestaña. */
  href?: string;
  external?: boolean;
  /** Ícono visible en la fila (máximo dos: ver y la acción principal). El resto va al menú "⋯". */
  primary?: boolean;
  /** Siempre va al final del menú, en rojo. */
  destructive?: boolean;
  /** No aplica a esta fila: se guarda su espacio para que los íconos queden alineados. */
  hidden?: boolean;
  disabled?: boolean;
  /** Sin este permiso (o alguno de la lista) la acción no existe para el usuario. */
  permission?: string | string[];
  /** Pide confirmación antes de ejecutar. */
  confirm?: { title: React.ReactNode; description?: React.ReactNode; confirmLabel?: string };
};

const ICON_BUTTON = "size-8 shrink-0 text-muted-foreground hover:text-foreground [&_svg]:size-4";

/** Hueco de una acción que no aplica a la fila: solo ocupa lugar si otra fila de la tabla sí la tiene. */
const SLOT = {
  first: "hidden size-8 shrink-0 [table:has([data-row-action=first])_&]:block",
  second: "hidden size-8 shrink-0 [table:has([data-row-action=second])_&]:block",
  menu: "hidden size-8 shrink-0 [table:has([data-row-action=menu])_&]:block",
};

/**
 * Acciones de una fila, iguales en todas las tablas: íconos sin borde en línea
 * (ojo para ver, más la acción principal) y lo demás en el menú "⋯".
 */
export function RowActions({ actions, className }: { actions: RowAction[]; className?: string }) {
  const { canAny } = useAccess();
  const [confirming, setConfirming] = React.useState<RowAction | null>(null);

  const allowed = actions.filter((a) => !a.permission || canAny([a.permission].flat()));
  const inline = allowed.filter((a) => a.primary && !a.destructive);
  const rest = allowed.filter((a) => !a.primary || a.destructive);
  const menu = [...rest.filter((a) => !a.destructive), ...rest.filter((a) => a.destructive)].filter((a) => !a.hidden);
  // Sin nada que hacer en ninguna fila, la columna entera se esconde (ver globals.css).
  if (allowed.length === 0) return <span data-no-actions hidden />;

  const run = (a: RowAction) => (a.confirm ? setConfirming(a) : a.onSelect?.());
  const link = (a: RowAction, children: React.ReactNode, label?: string) =>
    a.external ? (
      <a href={a.href} target="_blank" rel="noreferrer" aria-label={label}>{children}</a>
    ) : (
      <Link href={a.href!} aria-label={label}>{children}</Link>
    );

  return (
    // Las filas con clic propio no deben reaccionar a sus acciones.
    <div className={cn("flex items-center justify-end", className)} onClick={(e) => e.stopPropagation()}>
      {inline.map((a, i) => {
        const slot = i === 0 ? "first" : "second";
        return a.hidden ? (
          <span key={a.label} className={SLOT[slot]} aria-hidden />
        ) : (
          <Tooltip key={a.label}>
            <TooltipTrigger asChild>
              {a.href ? (
                <Button asChild data-row-action={slot} variant="ghost" size="icon" className={ICON_BUTTON}>{link(a, a.icon, a.label)}</Button>
              ) : (
                <Button type="button" data-row-action={slot} variant="ghost" size="icon" className={ICON_BUTTON} aria-label={a.label} disabled={a.disabled} onClick={() => run(a)}>
                  {a.icon}
                </Button>
              )}
            </TooltipTrigger>
            <TooltipContent>{a.label}</TooltipContent>
          </Tooltip>
        );
      })}

      {menu.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" data-row-action="menu" variant="ghost" size="icon" className={ICON_BUTTON} aria-label="Más acciones">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            {menu.map((a, i) => (
              <React.Fragment key={a.label}>
                {a.destructive && i > 0 && !menu[i - 1].destructive && <DropdownMenuSeparator />}
                {a.href ? (
                  <DropdownMenuItem asChild>{link(a, <>{a.icon}{a.label}</>)}</DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    disabled={a.disabled}
                    onSelect={() => run(a)}
                    className={a.destructive ? "text-destructive focus:text-destructive [&_svg]:text-destructive" : undefined}
                  >
                    {a.icon}
                    {a.label}
                  </DropdownMenuItem>
                )}
              </React.Fragment>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : rest.length > 0 ? (
        <span className={SLOT.menu} aria-hidden />
      ) : null}

      {confirming?.confirm && (
        <ConfirmDialog
          {...confirming.confirm}
          confirmLabel={confirming.confirm.confirmLabel ?? confirming.label}
          destructive={!!confirming.destructive}
          onClose={() => setConfirming(null)}
          onConfirm={() => { confirming.onSelect?.(); setConfirming(null); }}
        />
      )}
    </div>
  );
}
