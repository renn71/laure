"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EditOnly } from "@/components/edit-only";
import { useAuth } from "@/hooks/use-auth";
import { apiFetch } from "@/lib/api";

async function getSettings(farmId: string): Promise<{ retroactiveLimitDays: number }> {
  const res = await apiFetch(`/farms/${farmId}/settings`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function saveSettings(farmId: string, retroactiveLimitDays: number) {
  const res = await apiFetch(`/farms/${farmId}/settings`, { method: "PATCH", json: { retroactiveLimitDays } });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<{ retroactiveLimitDays: number }>;
}

export default function RecordsSettingsPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();
  const [days, setDays] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["farm-settings", farmId],
    queryFn: () => getSettings(farmId),
    enabled: !!farmId,
  });

  useEffect(() => {
    if (data) setDays(String(data.retroactiveLimitDays));
  }, [data]);

  const save = useMutation({
    mutationFn: () => saveSettings(farmId, parseInt(days, 10)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["farm-settings", farmId] });
      toast.success("Configuración guardada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const value = parseInt(days, 10);
  const valid = value >= 1 && value <= 365;

  return (
    <EditOnly permission="settings.farm.edit">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registros con fecha pasada</CardTitle>
          <CardDescription>
            Para que los indicadores sean confiables, solo un administrador puede registrar o corregir eventos (partos, destetes,
            pesajes, bajas) con una fecha más antigua que este límite. Los demás usuarios ven un aviso para pedírselo a un administrador.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <Skeleton className="h-10 w-48" />
          ) : (
            <div className="flex items-end gap-3">
              <div className="space-y-1.5">
                <Label>Días permitidos hacia atrás</Label>
                <Input type="number" min={1} max={365} className="w-40" value={days} onChange={(e) => setDays(e.target.value)} />
              </div>
              <Button disabled={!valid || save.isPending || value === data?.retroactiveLimitDays} onClick={() => save.mutate()}>
                Guardar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </EditOnly>
  );
}
