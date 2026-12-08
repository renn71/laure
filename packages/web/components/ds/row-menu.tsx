"use client";

import * as React from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type RowMenuItem =
  | { separator: true }
  | { label: string; icon?: React.ReactNode; onSelect: () => void; destructive?: boolean; hidden?: boolean };

/** Menú "⋯" de acciones por fila. Los items con `hidden` se omiten. */
export function RowMenu({ items, className, width = "w-56" }: { items: RowMenuItem[]; className?: string; width?: string }) {
  const visible = items.filter((i) => !("hidden" in i && i.hidden));
  // Quita separadores iniciales, finales o duplicados.
  const clean = visible.filter((it, i, arr) => {
    if (!("separator" in it)) return true;
    return i > 0 && i < arr.length - 1 && !("separator" in arr[i - 1]);
  });
  if (clean.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className={cn("size-7", className)} aria-label="Acciones">
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={width}>
        {clean.map((it, i) =>
          "separator" in it ? (
            <DropdownMenuSeparator key={i} />
          ) : (
            <DropdownMenuItem
              key={i}
              onSelect={it.onSelect}
              className={it.destructive ? "text-destructive focus:text-destructive [&_svg]:text-destructive" : undefined}
            >
              {it.icon}
              {it.label}
            </DropdownMenuItem>
          )
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
