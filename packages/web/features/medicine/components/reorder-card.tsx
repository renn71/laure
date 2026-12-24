"use client";

import { fmtQty } from "@/lib/format";
import { useAccess } from "@/features/access/hooks/use-access";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useCanOpen } from "@/components/access-link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { listReorder } from "../lib/api";

/** `showEmpty`: dentro de una pestaña, muestra la tarjeta aunque no haya nada que comprar. */
export function ReorderCard({ category, showEmpty }: { category?: string; showEmpty?: boolean }) {
  const canOpen = useCanOpen();
  const featureOn = useAccess().isOn("reorder");
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data = [] } = useQuery({ queryKey: ["inventory", farmId, "reorder"], queryFn: () => listReorder(farmId), enabled: !!farmId });
  const rows = data.filter((r) => !category || r.category === category);
  if (!featureOn) return null;
  if (rows.length === 0 && !showEmpty) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">Conviene comprar</CardTitle>
          <CardDescription>Bajo el mínimo o con menos de 14 días de consumo, descontando lo que ya está pedido.</CardDescription>
        </div>
        {canOpen("/finanzas/compras") && (
          <Button size="sm" variant="outline" asChild>
            <Link href="/finanzas/compras">Ir a compras</Link>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">Nada por ahora: todo está sobre el mínimo y alcanza para más de 14 días.</p> : (
        <ul className="divide-y rounded-lg border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span>
                {r.name} · quedan {fmtQty(r.stock)} {r.unit}
                {r.daysLeft != null ? ` (${r.daysLeft} días)` : ""}
                {r.onOrder > 0 ? ` · pedido ${r.onOrder}` : ""}
              </span>
              <span className="font-medium">
                Pedir {fmtQty(r.suggested)} {r.unit}
              </span>
            </li>
          ))}
        </ul>
        )}
      </CardContent>
    </Card>
  );
}
