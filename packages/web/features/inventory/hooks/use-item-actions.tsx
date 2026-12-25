"use client";

import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import type { RowAction } from "@/components/ds/row-actions";
import { EditItemDialog } from "../components/edit-item-dialog";
import { deleteInventoryItem, updateInventoryItem } from "../lib/api";
import type { InventoryItem } from "../types";

/** Editar, archivar y eliminar un insumo: las mismas acciones en Existencias y en Medicamentos. */
export function useItemActions(farmId: string | null): { itemActions: (item: InventoryItem) => RowAction[]; itemDialogs: ReactNode } {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<InventoryItem | null>(null);

  const run = useMutation({
    mutationFn: async ({ item, action }: { item: InventoryItem; action: "archive" | "restore" | "delete" }) => {
      if (action === "delete") await deleteInventoryItem(farmId!, item.id);
      else await updateInventoryItem(farmId!, item.id, { archived: action === "archive" });
    },
    onSuccess: async (_, { item, action }) => {
      await Promise.all(["inventory", "warehouses", "warehouse", "valuation"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success(`${item.name}: ${action === "archive" ? "archivado" : action === "restore" ? "restaurado" : "eliminado"}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const itemActions = (item: InventoryItem): RowAction[] =>
    item.archivedAt
      ? [{ label: "Restaurar", icon: <ArchiveRestore />, primary: true, permission: "warehouse.stock.edit", onSelect: () => run.mutate({ item, action: "restore" }) }]
      : [
          { label: "Editar", icon: <Pencil />, permission: "warehouse.stock.edit", onSelect: () => setEditing(item) },
          {
            label: "Archivar", icon: <Archive />, permission: "warehouse.stock.edit", onSelect: () => run.mutate({ item, action: "archive" }),
            confirm: {
              title: `¿Archivar ${item.name}?`,
              description: "Deja de aparecer en listas y avisos; su historial se conserva y puedes restaurarlo cuando quieras. Tiene que estar sin stock.",
              confirmLabel: "Archivar",
            },
          },
          {
            label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "warehouse.stock.delete", onSelect: () => run.mutate({ item, action: "delete" }),
            confirm: { title: `¿Eliminar ${item.name}?`, description: "Solo se puede eliminar un insumo que nunca tuvo movimientos. Si ya se usó, archívalo." },
          },
        ];

  return {
    itemActions,
    itemDialogs: editing && farmId ? <EditItemDialog item={editing} farmId={farmId} onClose={() => setEditing(null)} /> : null,
  };
}
