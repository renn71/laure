"use client";

import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerClose, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

/** Panel lateral de filtros. Poner `FilterGroup` dentro. */
export function FilterDrawer({
  open,
  onOpenChange,
  onClear,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onClear: () => void;
  children: React.ReactNode;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction="right">
      <DrawerContent className="flex flex-col gap-0 p-0">
        <DrawerHeader className="border-b px-4 py-3"><DrawerTitle>Filtros</DrawerTitle></DrawerHeader>
        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">{children}</div>
        <DrawerFooter className="border-t">
          <Button variant="outline" onClick={onClear} className="w-full">Limpiar filtros</Button>
          <DrawerClose asChild><Button className="w-full">Aplicar</Button></DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

/** Grupo de casillas de filtro multi-selección. */
export function FilterGroup<T extends string>({
  title,
  options,
  selected,
  onChange,
  renderLabel,
}: {
  title: string;
  options: readonly T[];
  selected: T[];
  onChange: (next: T[]) => void;
  renderLabel: (o: T) => React.ReactNode;
}) {
  const toggle = (o: T) => onChange(selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o]);
  const id = React.useId();
  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <div className="space-y-1">
        {options.map((o) => (
          <div key={o} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted" onClick={() => toggle(o)}>
            <Checkbox id={`${id}-${o}`} checked={selected.includes(o)} onCheckedChange={() => toggle(o)} onClick={(e) => e.stopPropagation()} />
            <Label htmlFor={`${id}-${o}`} className="cursor-pointer text-[13px] font-normal" onClick={(e) => e.stopPropagation()}>
              {renderLabel(o)}
            </Label>
          </div>
        ))}
      </div>
    </div>
  );
}
