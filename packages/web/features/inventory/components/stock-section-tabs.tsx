"use client";

import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/features/access/hooks/use-access";
import { ExpiryLotsCard } from "@/features/compliance/components/expiry-lots-card";
import { listLots } from "@/features/compliance/lib/api";
import { ReorderCard } from "@/features/medicine/components/reorder-card";
import { listReorder } from "@/features/medicine/lib/api";
import { listInventory } from "@/features/inventory/lib/api";
import type { InventoryCategory } from "@/features/inventory/types";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

function Count({ n, tone }: { n: number; tone?: "danger" | "warning" }) {
  if (n <= 0) return null;
  return (
    <span
      className={cn(
        "ml-1.5 rounded-full px-1.5 text-[10px] font-medium tabular-nums",
        tone === "danger" ? "bg-destructive/15 text-destructive" : tone === "warning" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-muted text-muted-foreground",
      )}
    >
      {n}
    </span>
  );
}

/**
 * Pestañas de una página de stock: existencias, qué conviene comprar y lotes con vencimiento.
 * Las dos últimas salen solo si su función está encendida; sin ninguna, se muestra el stock solo.
 */
export function StockSectionTabs({ category, children }: { category?: InventoryCategory; children: ReactNode }) {
  const { isOn } = useAccess();
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const showReorder = isOn("reorder");
  const showLots = isOn("lots");

  // Mismas claves que las tarjetas: react-query comparte la respuesta.
  const { data: reorder = [] } = useQuery({ queryKey: ["inventory", farmId, "reorder"], queryFn: () => listReorder(farmId), enabled: !!farmId && showReorder });
  const { data: lots = [] } = useQuery({ queryKey: ["inventory-lots", farmId], queryFn: () => listLots(farmId), enabled: !!farmId && showLots });
  const { data: items = [] } = useQuery({ queryKey: ["inventory", farmId, "for-lots"], queryFn: () => listInventory(farmId), enabled: !!farmId && showLots });

  if (!showReorder && !showLots) return <>{children}</>;

  const toBuy = reorder.filter((r) => !category || r.category === category).length;
  const inScope = (itemId: string) => items.some((i) => i.id === itemId && (category ? i.category === category : i.category !== "TOOL"));
  const now = Date.now();
  const liveLots = lots.filter((l) => l.quantity > 0 && inScope(l.itemId));
  const expired = liveLots.filter((l) => new Date(l.expiresAt).getTime() < now).length;
  const soon = liveLots.filter((l) => {
    const t = new Date(l.expiresAt).getTime();
    return t >= now && t - now <= 30 * 86_400_000;
  }).length;

  return (
    <Tabs defaultValue="stock" className="gap-4">
      <TabsList className="h-auto flex-wrap">
        <TabsTrigger value="stock">Existencias</TabsTrigger>
        {showReorder && (
          <TabsTrigger value="reorder">
            Conviene comprar
            <Count n={toBuy} tone="warning" />
          </TabsTrigger>
        )}
        {showLots && (
          <TabsTrigger value="lots">
            Lotes y vencimientos
            <Count n={expired + soon} tone={expired > 0 ? "danger" : "warning"} />
          </TabsTrigger>
        )}
      </TabsList>
      <TabsContent value="stock" className="flex flex-col gap-4">
        {children}
      </TabsContent>
      {showReorder && (
        <TabsContent value="reorder">
          <ReorderCard category={category} showEmpty />
        </TabsContent>
      )}
      {showLots && (
        <TabsContent value="lots">
          <ExpiryLotsCard category={category} />
        </TabsContent>
      )}
    </Tabs>
  );
}
