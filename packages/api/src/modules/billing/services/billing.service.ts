import {
  prisma,
  PlanInterval,
  SubscriptionInvoiceStatus,
  SubscriptionStatus,
  type PaymentMethod,
} from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { invoiceDueDate } from "../lib/billing-rules.js";
import { invalidateAccess } from "../../../core/access.js";

const round2 = (n: number) => Number(n.toFixed(2));

function addInterval(date: Date, interval: PlanInterval): Date {
  const next = new Date(date);
  if (interval === PlanInterval.YEARLY) next.setFullYear(next.getFullYear() + 1);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

async function nextInvoiceNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.subscriptionInvoice.count({
    where: { number: { startsWith: `SUB-${year}-` } },
  });
  return `SUB-${year}-${String(count + 1).padStart(5, "0")}`;
}

// ── Planes ────────────────────────────────────────────────────────────────────

export async function listPlans(includeInactive = false) {
  return prisma.plan.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { priceBob: "asc" }],
    include: { _count: { select: { subscriptions: true } } },
  });
}

export async function createPlan(data: {
  code: string;
  name: string;
  description?: string;
  priceBob: number;
  interval: PlanInterval;
  trialDays: number;
  maxUsers?: number;
  maxAnimals?: number;
  maxBarns?: number;
  features?: string[];
  sortOrder: number;
}) {
  const existing = await prisma.plan.findUnique({ where: { code: data.code } });
  if (existing) throw new AppError(409, "Ya existe un plan con ese código", "PLAN_CODE_TAKEN");
  return prisma.plan.create({ data: { ...data, features: data.features ?? [] } });
}

export async function updatePlan(id: string, data: Record<string, unknown>) {
  const plan = await prisma.plan.findUnique({ where: { id } });
  if (!plan) throw new AppError(404, "Plan no encontrado", "PLAN_NOT_FOUND");
  return prisma.plan.update({ where: { id }, data });
}

// ── Suscripciones ─────────────────────────────────────────────────────────────

const subscriptionInclude = {
  farm: { select: { id: true, name: true, city: true } },
  plan: true,
  invoices: { orderBy: { issuedAt: "desc" as const }, take: 12 },
} as const;

export async function listSubscriptions(status?: SubscriptionStatus) {
  return prisma.subscription.findMany({
    where: status ? { status } : {},
    include: subscriptionInclude,
    orderBy: { currentPeriodEnd: "asc" },
  });
}

/** Alta o cambio de plan de una granja; emite la factura del periodo si no es prueba. */
export async function assignPlan(farmId: string, planId: string, opts: { startTrial?: boolean; notes?: string } = {}) {
  const [farm, plan] = await Promise.all([
    prisma.farm.findUnique({ where: { id: farmId } }),
    prisma.plan.findUnique({ where: { id: planId } }),
  ]);
  if (!farm) throw new AppError(404, "Granja no encontrada", "FARM_NOT_FOUND");
  if (!plan) throw new AppError(404, "Plan no encontrado", "PLAN_NOT_FOUND");

  const now = new Date();
  const trial = opts.startTrial !== false && plan.trialDays > 0;
  const currentPeriodStart = now;
  const currentPeriodEnd = trial
    ? new Date(now.getTime() + plan.trialDays * 86_400_000)
    : addInterval(now, plan.interval);

  invalidateAccess(farmId);
  return prisma.$transaction(async (tx) => {
    const subscription = await tx.subscription.upsert({
      where: { farmId },
      create: {
        farmId,
        planId,
        status: trial ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE,
        trialEndsAt: trial ? currentPeriodEnd : null,
        currentPeriodStart,
        currentPeriodEnd,
        priceBob: plan.priceBob,
        notes: opts.notes,
      },
      update: {
        planId,
        status: trial ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE,
        trialEndsAt: trial ? currentPeriodEnd : null,
        currentPeriodStart,
        currentPeriodEnd,
        priceBob: plan.priceBob,
        cancelledAt: null,
        suspendedAt: null,
        notes: opts.notes,
      },
    });

    if (!trial && Number(plan.priceBob) > 0) {
      await tx.subscriptionInvoice.create({
        data: {
          subscriptionId: subscription.id,
          number: await nextInvoiceNumber(),
          status: SubscriptionInvoiceStatus.ISSUED,
          periodStart: currentPeriodStart,
          periodEnd: currentPeriodEnd,
          issuedAt: now,
          dueDate: new Date(now.getTime() + 15 * 86_400_000),
          amountBob: plan.priceBob,
        },
      });
    }

    return tx.subscription.findUniqueOrThrow({ where: { id: subscription.id }, include: subscriptionInclude });
  });
}

export async function setSubscriptionStatus(farmId: string, status: SubscriptionStatus, notes?: string) {
  const subscription = await prisma.subscription.findUnique({ where: { farmId } });
  if (!subscription) throw new AppError(404, "La granja no tiene suscripción", "SUBSCRIPTION_NOT_FOUND");
  invalidateAccess(farmId);
  return prisma.subscription.update({
    where: { farmId },
    data: {
      status,
      notes: notes ?? subscription.notes,
      cancelledAt: status === SubscriptionStatus.CANCELLED ? new Date() : null,
      suspendedAt: status === SubscriptionStatus.SUSPENDED ? new Date() : null,
    },
    include: subscriptionInclude,
  });
}

/** Renueva un periodo y emite su factura. Idempotente dentro del periodo vigente. */
export async function renewSubscription(farmId: string) {
  const subscription = await prisma.subscription.findUnique({ where: { farmId }, include: { plan: true } });
  if (!subscription) throw new AppError(404, "La granja no tiene suscripción", "SUBSCRIPTION_NOT_FOUND");
  if (subscription.status === SubscriptionStatus.CANCELLED) {
    throw new AppError(409, "La suscripción está cancelada", "SUBSCRIPTION_CANCELLED");
  }
  const now = new Date();
  const periodStart = subscription.currentPeriodEnd > now ? subscription.currentPeriodEnd : now;
  const periodEnd = addInterval(periodStart, subscription.plan.interval);
  invalidateAccess(farmId);

  return prisma.$transaction(async (tx) => {
    // Un plan gratuito solo extiende el periodo: no hay nada que cobrar.
    if (Number(subscription.priceBob) > 0) {
      await tx.subscriptionInvoice.create({
        data: {
          subscriptionId: subscription.id,
          number: await nextInvoiceNumber(),
          status: SubscriptionInvoiceStatus.ISSUED,
          periodStart,
          periodEnd,
          issuedAt: now,
          dueDate: invoiceDueDate(now, periodStart),
          amountBob: subscription.priceBob,
        },
      });
    }
    return tx.subscription.update({
      where: { farmId },
      data: {
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        trialEndsAt: null,
      },
      include: subscriptionInclude,
    });
  });
}

// ── Facturas de plataforma ────────────────────────────────────────────────────

export async function listInvoices(status?: SubscriptionInvoiceStatus) {
  const invoices = await prisma.subscriptionInvoice.findMany({
    where: status ? { status } : {},
    include: { subscription: { include: { farm: { select: { id: true, name: true } }, plan: { select: { name: true } } } } },
    orderBy: { issuedAt: "desc" },
    take: 300,
  });
  const now = new Date();
  return invoices.map((i) => ({
    ...i,
    isOverdue: i.status !== SubscriptionInvoiceStatus.PAID && i.dueDate < now,
  }));
}

export async function payInvoice(
  invoiceId: string,
  body: { amountBob: number; paymentMethod: PaymentMethod; paymentReference?: string; paidAt?: string },
) {
  const invoice = await prisma.subscriptionInvoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) throw new AppError(404, "Factura no encontrada", "INVOICE_NOT_FOUND");
  if (invoice.status === SubscriptionInvoiceStatus.PAID) {
    throw new AppError(409, "La factura ya está pagada", "INVOICE_PAID");
  }
  const paidAmountBob = round2(Number(invoice.paidAmountBob) + body.amountBob);
  const fullyPaid = paidAmountBob >= Number(invoice.amountBob) - 0.01;
  const paidAt = body.paidAt ? new Date(body.paidAt) : new Date();

  return prisma.$transaction(async (tx) => {
    const updated = await tx.subscriptionInvoice.update({
      where: { id: invoiceId },
      data: {
        paidAmountBob,
        status: fullyPaid ? SubscriptionInvoiceStatus.PAID : invoice.status,
        paidAt: fullyPaid ? paidAt : null,
        paymentMethod: body.paymentMethod,
        paymentReference: body.paymentReference,
      },
    });
    if (fullyPaid) {
      // Un pago al día reactiva una suscripción suspendida por mora (al instante: se descarta el caché de permisos).
      await tx.subscription.updateMany({
        where: { id: invoice.subscriptionId, status: { in: [SubscriptionStatus.PAST_DUE, SubscriptionStatus.SUSPENDED] } },
        data: { status: SubscriptionStatus.ACTIVE, suspendedAt: null },
      });
      const sub = await tx.subscription.findUnique({ where: { id: invoice.subscriptionId }, select: { farmId: true } });
      if (sub) invalidateAccess(sub.farmId);
    }
    return updated;
  });
}

/** Marca vencidas las facturas pasadas de fecha y pone la suscripción en mora. */
export async function runDunning() {
  const now = new Date();
  const overdue = await prisma.subscriptionInvoice.findMany({
    where: { status: SubscriptionInvoiceStatus.ISSUED, dueDate: { lt: now } },
    select: { id: true, subscriptionId: true },
  });
  if (overdue.length === 0) return { markedOverdue: 0, pastDue: 0 };

  const [invoices, subs] = await prisma.$transaction([
    prisma.subscriptionInvoice.updateMany({
      where: { id: { in: overdue.map((i) => i.id) } },
      data: { status: SubscriptionInvoiceStatus.OVERDUE },
    }),
    prisma.subscription.updateMany({
      where: { id: { in: [...new Set(overdue.map((i) => i.subscriptionId))] }, status: SubscriptionStatus.ACTIVE },
      data: { status: SubscriptionStatus.PAST_DUE },
    }),
  ]);
  return { markedOverdue: invoices.count, pastDue: subs.count };
}

// ── Métricas SaaS ─────────────────────────────────────────────────────────────

export async function getPlatformMetrics() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [farms, users, subs, invoicesPaid, invoicesOpen, activeFarms] = await Promise.all([
    prisma.farm.count(),
    prisma.user.count(),
    prisma.subscription.findMany({ include: { plan: { select: { name: true, interval: true } } } }),
    prisma.subscriptionInvoice.aggregate({
      where: { status: SubscriptionInvoiceStatus.PAID, paidAt: { gte: monthStart } },
      _sum: { paidAmountBob: true },
      _count: true,
    }),
    prisma.subscriptionInvoice.aggregate({
      where: { status: { in: [SubscriptionInvoiceStatus.ISSUED, SubscriptionInvoiceStatus.OVERDUE] } },
      _sum: { amountBob: true },
      _count: true,
    }),
    prisma.farm.count({ where: { subscription: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } } } }),
  ]);

  // MRR: normaliza los planes anuales a mensuales.
  const mrrBob = round2(
    subs
      .filter((s) => s.status === SubscriptionStatus.ACTIVE)
      .reduce((acc, s) => acc + (s.plan.interval === PlanInterval.YEARLY ? Number(s.priceBob) / 12 : Number(s.priceBob)), 0),
  );

  const byStatus = subs.reduce<Record<string, number>>((acc, s) => {
    acc[s.status] = (acc[s.status] ?? 0) + 1;
    return acc;
  }, {});

  return {
    farms,
    activeFarms,
    users,
    subscriptions: { total: subs.length, byStatus },
    mrrBob,
    arrBob: round2(mrrBob * 12),
    collectedThisMonthBob: round2(Number(invoicesPaid._sum.paidAmountBob ?? 0)),
    paidInvoicesThisMonth: invoicesPaid._count,
    openReceivableBob: round2(Number(invoicesOpen._sum.amountBob ?? 0)),
    openInvoices: invoicesOpen._count,
  };
}

/** Suscripción vista por la propia granja (para banners de plan/límites). */
export async function getFarmSubscription(farmId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { farmId },
    include: { plan: true, invoices: { where: { status: { not: SubscriptionInvoiceStatus.PAID } }, orderBy: { dueDate: "asc" } } },
  });
  if (!subscription) return { subscription: null, usage: null };

  const [users, animals, barns] = await Promise.all([
    prisma.farmMembership.count({ where: { farmId, isActive: true } }),
    prisma.animal.count({ where: { farmId, status: "ALIVE" } }),
    prisma.barn.count({ where: { farmId } }),
  ]);

  const { plan } = subscription;
  const daysLeft = Math.ceil((subscription.currentPeriodEnd.getTime() - Date.now()) / 86_400_000);

  return {
    subscription: { ...subscription, daysLeft },
    usage: {
      users: { used: users, limit: plan.maxUsers, exceeded: plan.maxUsers !== null && users > plan.maxUsers },
      animals: { used: animals, limit: plan.maxAnimals, exceeded: plan.maxAnimals !== null && animals > plan.maxAnimals },
      barns: { used: barns, limit: plan.maxBarns, exceeded: plan.maxBarns !== null && barns > plan.maxBarns },
    },
  };
}
