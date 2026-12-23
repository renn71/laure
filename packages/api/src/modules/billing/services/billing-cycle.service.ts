import { prisma, FarmRole, SubscriptionInvoiceStatus, SubscriptionStatus, type PaymentMethod } from "@greeet/database";
import { z } from "zod";
import { AppError } from "../../../core/errors.js";
import { invalidateAccess } from "../../../core/access.js";
import { sendMail } from "../../../lib/mailer.js";
import { sendPushToUsers } from "../../../lib/push.js";
import { boDate, DEFAULT_GRACE_DAYS, planBillingActions, type SubscriptionSnapshot } from "../lib/billing-rules.js";
import { renewSubscription } from "./billing.service.js";

/**
 * Cobro automático de suscripciones: lo llama el programador (cada 30 min, es idempotente).
 * Se apaga con BILLING_AUTOMATION=0 (p. ej. mientras se cobra todo a mano).
 */

const bob = (n: unknown) => `Bs ${Number(n).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function graceDays(): number {
  const n = Number(process.env.BILLING_GRACE_DAYS);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_GRACE_DAYS;
}

/** Aviso a los administradores de la granja: correo + celular (queda en la bandeja Avisos). */
async function notifyFarmAdmins(farmId: string, subject: string, text: string): Promise<void> {
  try {
    const admins = await prisma.farmMembership.findMany({
      where: { farmId, isActive: true, role: FarmRole.FARM_ADMIN },
      select: { userId: true, user: { select: { email: true } } },
    });
    await sendPushToUsers(
      farmId,
      admins.map((a) => a.userId),
      { title: subject, body: text.split("\n")[0], data: { type: "billing" } },
    );
    for (const a of admins) if (a.user.email) await sendMail(a.user.email, `Dehesa · ${subject}`, text);
  } catch (e) {
    console.error("[billing] aviso", e);
  }
}

async function notifySuperadmins(subject: string, text: string): Promise<void> {
  try {
    const supers = await prisma.user.findMany({ where: { platformLevel: "superadmin", isActive: true }, select: { email: true } });
    for (const u of supers) if (u.email) await sendMail(u.email, `Dehesa · ${subject}`, text);
  } catch (e) {
    console.error("[billing] aviso superadmin", e);
  }
}

export async function runBillingCycle(now = new Date()): Promise<{ renewed: number; overdue: number; suspended: number }> {
  if (process.env.BILLING_AUTOMATION === "0") return { renewed: 0, overdue: 0, suspended: 0 };

  // 1) Mora: facturas vencidas → OVERDUE y la suscripción activa → PAST_DUE (sigue trabajando normal).
  const newlyOverdue = await prisma.subscriptionInvoice.findMany({
    where: { status: SubscriptionInvoiceStatus.ISSUED, dueDate: { lt: now } },
    include: { subscription: { select: { id: true, farmId: true, status: true } } },
  });
  for (const inv of newlyOverdue) {
    await prisma.$transaction([
      prisma.subscriptionInvoice.update({ where: { id: inv.id }, data: { status: SubscriptionInvoiceStatus.OVERDUE } }),
      prisma.subscription.updateMany({
        where: { id: inv.subscriptionId, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
        data: { status: SubscriptionStatus.PAST_DUE },
      }),
    ]);
    await notifyFarmAdmins(
      inv.subscription.farmId,
      "Factura vencida",
      `La factura ${inv.number} por ${bob(inv.amountBob)} venció el ${boDate(inv.dueDate)}.\n` +
        `Podés seguir trabajando normal; si no se paga en ${graceDays()} días la granja queda en solo lectura (sin perder datos).\n` +
        `Los datos de pago están en Configuración → Mi plan.`,
    );
  }

  // 2) Renovaciones y suspensiones.
  const subs = await prisma.subscription.findMany({
    where: { status: { in: [SubscriptionStatus.TRIALING, SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] } },
    select: {
      farmId: true,
      status: true,
      currentPeriodEnd: true,
      invoices: {
        where: { status: { in: [SubscriptionInvoiceStatus.ISSUED, SubscriptionInvoiceStatus.OVERDUE] } },
        orderBy: { dueDate: "asc" },
        take: 1,
        select: { dueDate: true },
      },
    },
  });
  const snapshots: SubscriptionSnapshot[] = subs.map((s) => ({
    farmId: s.farmId,
    status: s.status,
    currentPeriodEnd: s.currentPeriodEnd,
    oldestUnpaidDue: s.invoices[0]?.dueDate ?? null,
  }));

  let renewed = 0;
  let suspended = 0;
  for (const a of planBillingActions(snapshots, now, graceDays())) {
    try {
      if (a.action === "renew") {
        const wasTrial = snapshots.find((s) => s.farmId === a.farmId)?.status === "TRIALING";
        const sub = await renewSubscription(a.farmId);
        renewed++;
        const inv = sub.invoices[0];
        if (inv && inv.issuedAt.getTime() >= now.getTime() - 60_000) {
          await notifyFarmAdmins(
            a.farmId,
            wasTrial ? "Terminó tu prueba: factura emitida" : "Nueva factura",
            `Factura ${inv.number} por ${bob(inv.amountBob)}, periodo ${boDate(inv.periodStart)} al ${boDate(inv.periodEnd)}. Vence el ${boDate(inv.dueDate)}.\n` +
              `Pagá por QR o transferencia y avisá desde Configuración → Mi plan → "Ya pagué".`,
          );
        }
      } else {
        await prisma.subscription.update({
          where: { farmId: a.farmId },
          data: { status: SubscriptionStatus.SUSPENDED, suspendedAt: now },
        });
        invalidateAccess(a.farmId);
        suspended++;
        await notifyFarmAdmins(
          a.farmId,
          "Granja en solo lectura",
          `Por una factura impaga la granja pasó a solo lectura: se pueden ver todos los datos pero no cargar nuevos.\n` +
            `Apenas se confirme el pago vuelve a funcionar normal. Los datos de pago están en Configuración → Mi plan.`,
        );
      }
    } catch (e) {
      console.error("[billing]", a, e);
    }
  }
  return { renewed, overdue: newlyOverdue.length, suspended };
}

// ── Aviso de pago desde la granja ─────────────────────────────────────────────

export const reportPaymentSchema = z.object({
  method: z.enum(["TRANSFER", "DEPOSIT", "CASH", "OTHER"]),
  reference: z.string().trim().min(1, "Poné el número de comprobante").max(120),
  note: z.string().trim().max(500).optional(),
});

export async function reportPayment(farmId: string, invoiceId: string, body: z.infer<typeof reportPaymentSchema>) {
  const invoice = await prisma.subscriptionInvoice.findFirst({
    where: { id: invoiceId, subscription: { farmId } },
    include: { subscription: { select: { farm: { select: { name: true } } } } },
  });
  if (!invoice) throw new AppError(404, "Factura no encontrada", "INVOICE_NOT_FOUND");
  if (invoice.status === SubscriptionInvoiceStatus.PAID || invoice.status === SubscriptionInvoiceStatus.VOID) {
    throw new AppError(409, "Esta factura no tiene saldo pendiente", "INVOICE_CLOSED");
  }
  const updated = await prisma.subscriptionInvoice.update({
    where: { id: invoiceId },
    data: {
      reportedAt: new Date(),
      reportedMethod: body.method as PaymentMethod,
      reportedReference: body.reference,
      reportedNote: body.note ?? null,
    },
  });
  await notifySuperadmins(
    `Pago informado: ${invoice.subscription.farm.name}`,
    `${invoice.subscription.farm.name} informó el pago de la factura ${invoice.number} (${bob(invoice.amountBob)}).\n` +
      `Comprobante: ${body.reference}${body.note ? `\nNota: ${body.note}` : ""}\n` +
      `Confirmalo en Plataforma → Facturas → Cobrar.`,
  );
  return updated;
}

// ── Datos de pago (los define el superadmin, los ve cada granja) ──────────────

const PAYMENT_INFO_KEY = "billing.paymentInfo";

export const paymentInfoSchema = z.object({
  /** Banco, número de cuenta, titular, NIT/CI: texto libre. */
  instructions: z.string().trim().max(2000).default(""),
  /** Imagen del QR de cobro (data URL png/jpeg). */
  qrImage: z
    .string()
    .max(1_500_000, "La imagen del QR es muy pesada")
    .regex(/^data:image\/(png|jpe?g|webp);base64,/, "El QR debe ser una imagen")
    .nullable()
    .default(null),
  /** WhatsApp o teléfono para consultas de cobro. */
  contact: z.string().trim().max(80).default(""),
});
export type PaymentInfo = z.infer<typeof paymentInfoSchema>;

export async function getPaymentInfo(): Promise<PaymentInfo> {
  const row = await prisma.platformSetting.findUnique({ where: { key: PAYMENT_INFO_KEY } });
  const parsed = paymentInfoSchema.safeParse(row?.value ?? {});
  return parsed.success ? parsed.data : paymentInfoSchema.parse({});
}

export async function setPaymentInfo(info: PaymentInfo): Promise<PaymentInfo> {
  await prisma.platformSetting.upsert({
    where: { key: PAYMENT_INFO_KEY },
    create: { key: PAYMENT_INFO_KEY, value: info },
    update: { value: info },
  });
  return info;
}
