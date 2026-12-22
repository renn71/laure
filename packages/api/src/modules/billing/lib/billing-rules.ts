/**
 * Reglas puras del cobro de suscripciones (sin base de datos, para probarlas aisladas).
 *
 * Flujo real: la factura del siguiente periodo sale unos días antes de que termine el actual; la granja paga por
 * QR o transferencia y avisa desde "Mi plan"; el superadmin confirma el cobro. Si la factura vence queda en mora
 * (sigue trabajando normal) y pasado el periodo de gracia pasa a solo lectura, sin perder datos, hasta que pague.
 */

const DAY = 86_400_000;

/** Días antes del fin del periodo en que se emite la factura del siguiente. */
export const RENEWAL_LEAD_DAYS = 7;
/** Días para pagar, contados desde el inicio del periodo facturado (o desde hoy si ya empezó). */
export const PAYMENT_TERM_DAYS = 10;
/** Días en mora antes de pasar a solo lectura. */
export const DEFAULT_GRACE_DAYS = 15;

export function invoiceDueDate(now: Date, periodStart: Date): Date {
  const from = periodStart > now ? periodStart : now;
  return new Date(from.getTime() + PAYMENT_TERM_DAYS * DAY);
}

export type SubscriptionSnapshot = {
  farmId: string;
  status: "TRIALING" | "ACTIVE" | "PAST_DUE" | "SUSPENDED" | "CANCELLED";
  currentPeriodEnd: Date;
  /** Vencimiento de la factura impaga más antigua, si hay. */
  oldestUnpaidDue: Date | null;
};

export type BillingAction = { farmId: string; action: "renew" | "suspend" };

/** Qué hacer hoy con cada suscripción. La mora (marcar vencidas) se resuelve aparte, por factura. */
export function planBillingActions(subs: SubscriptionSnapshot[], now: Date, graceDays = DEFAULT_GRACE_DAYS): BillingAction[] {
  const out: BillingAction[] = [];
  const renewBefore = new Date(now.getTime() + RENEWAL_LEAD_DAYS * DAY);
  for (const s of subs) {
    if ((s.status === "ACTIVE" || s.status === "TRIALING") && s.currentPeriodEnd <= renewBefore && !s.oldestUnpaidDue) {
      out.push({ farmId: s.farmId, action: "renew" });
    } else if (s.status === "PAST_DUE" && s.oldestUnpaidDue && s.oldestUnpaidDue.getTime() + graceDays * DAY < now.getTime()) {
      out.push({ farmId: s.farmId, action: "suspend" });
    }
  }
  return out;
}

/** Fecha corta en hora de Bolivia, para los avisos. */
export function boDate(d: Date): string {
  return d.toLocaleDateString("es-BO", { timeZone: "America/La_Paz", day: "2-digit", month: "2-digit", year: "numeric" });
}
