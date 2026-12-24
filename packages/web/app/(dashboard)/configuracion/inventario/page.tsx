"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Skeleton } from "@/components/ui/skeleton";
import { EditOnly } from "@/components/edit-only";
import { useAuth } from "@/hooks/use-auth";
import { InventorySettingsForm } from "@/features/warehouses";
import { getInventorySettings, updateInventorySettings } from "@/features/warehouses/lib/api";

export default function InventorySettingsPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["inventory-settings", farmId],
    queryFn: () => getInventorySettings(farmId),
    enabled: !!farmId,
  });

  const save = useMutation({
    mutationFn: (patch: Parameters<typeof updateInventorySettings>[1]) => updateInventorySettings(farmId, patch),
    onSuccess: async (next) => {
      qc.setQueryData(["inventory-settings", farmId], next);
      await qc.invalidateQueries({ queryKey: ["inventory-context", farmId] });
      toast.success("Configuración de inventario guardada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <EditOnly permission="settings.farm.edit">
      <div className="space-y-4">
        {isLoading || !data ? (
          <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}</div>
        ) : (
          <InventorySettingsForm
            key={JSON.stringify(data)}
            mode="tenant"
            settings={data.settings}
            locks={data.locks}
            saving={save.isPending}
            onSave={({ settings }) => save.mutate(settings)}
          />
        )}
      </div>
    </EditOnly>
  );
}
