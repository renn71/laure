"use client";

// import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { useAccess } from "@/features/access/hooks/use-access";
import { useAuth } from "@/hooks/use-auth";
import { getFarmSubscription, unpaid, type FarmInvoice } from "../lib/api";

/** Impaga, sin pago avisado y vence en menos de 3 días. */
function dueSoon(i: FarmInvoice): boolean {
  return unpaid(i) && !i.reportedAt && new Date(i.dueDate).getTime() - Date.now() < 3 * 86_400_000;
}

/**
 * Franja arriba del panel cuando la suscripción necesita atención: prueba por terminar, factura vencida
 * o granja en solo lectura. A quien no es administrador le pide que le avise.
 */
export function SubscriptionBanner() {
  const { user } = useAuth();
  const { isSuperAdmin, isAdmin } = useAccess();
  const farmId = user?.activeFarmId ?? "";
  const q = useQuery({
    queryKey: ["farm-subscription", farmId],
    queryFn: () => getFarmSubscription(farmId),
    enabled: !!farmId && !isSuperAdmin,
    staleTime: 5 * 60_000,
  });
  const sub = q.data?.subscription;
  if (!sub) return null;

  let tone: "warn" | "danger" | null = null;
  let text = "";
  if (sub.status === "SUSPENDED") {
    tone = "danger";
    text = "La granja está en solo lectura por una factura impaga: se ven los datos pero no se pueden cargar nuevos.";
  } else if (sub.status === "PAST_DUE") {
    tone = "warn";
    text = "Hay una factura vencida. Regularizala para no pasar a solo lectura.";
  } else if (sub.status === "TRIALING" && sub.daysLeft <= 5) {
    tone = "warn";
    text = `La prueba gratis termina en ${Math.max(0, sub.daysLeft)} ${sub.daysLeft === 1 ? "día" : "días"}.`;
  } else if (sub.invoices.some(dueSoon)) {
    tone = "warn";
    text = "Tienes una factura por vencer.";
  }
  if (!tone) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm ${
        tone === "danger" ? "bg-destructive/10 text-destructive" : "bg-amber-500/10 text-amber-800 dark:text-amber-300"
      }`}
    >
      <span>{text}</span>
      {/* Mi plan está oculto por ahora (ver lib/settings-tabs.ts):
      {isAdmin && <Link href="/configuracion/plan" className="font-medium underline underline-offset-2">Ver Mi plan</Link>} */}
      {!isAdmin && <span className="opacity-80">Avisá al administrador de la granja.</span>}
    </div>
  );
}
