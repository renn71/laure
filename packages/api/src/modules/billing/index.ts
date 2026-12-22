import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";
import {
  PaymentMethod,
  PlanInterval,
  SubscriptionInvoiceStatus,
  SubscriptionStatus,
} from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertSuperAdmin } from "../../core/authz.js";
import { assertTenant } from "../../core/route-authz.js";
import { MODULE_KEYS } from "../../core/modules.js";
import { setFarmModules } from "../access/services/access.service.js";
import {
  listPlans,
  createPlan,
  updatePlan,
  listSubscriptions,
  assignPlan,
  setSubscriptionStatus,
  renewSubscription,
  listInvoices,
  payInvoice,
  runDunning,
  getPlatformMetrics,
  getFarmSubscription,
} from "./services/billing.service.js";
import {
  getPaymentInfo,
  paymentInfoSchema,
  reportPayment,
  reportPaymentSchema,
  runBillingCycle,
  setPaymentInfo,
} from "./services/billing-cycle.service.js";

const planSchema = z.object({
  code: z.string().min(2).max(40),
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  priceBob: z.number().min(0),
  interval: z.nativeEnum(PlanInterval).default(PlanInterval.MONTHLY),
  trialDays: z.number().int().min(0).max(120).default(14),
  maxUsers: z.number().int().positive().optional(),
  maxAnimals: z.number().int().positive().optional(),
  maxBarns: z.number().int().positive().optional(),
  /** Módulos del catálogo incluidos en el plan; sirven de plantilla al crear o asignar. */
  features: z.array(z.enum(MODULE_KEYS as [string, ...string[]])).optional(),
  sortOrder: z.number().int().default(0),
});

const assignPlanSchema = z.object({
  planId: z.string(),
  startTrial: z.boolean().optional(),
  /** Copia los módulos del plan a la granja. */
  applyModules: z.boolean().optional(),
  notes: z.string().max(500).optional(),
});

const statusSchema = z.object({
  status: z.nativeEnum(SubscriptionStatus),
  notes: z.string().max(500).optional(),
});

const payInvoiceSchema = z.object({
  amountBob: z.number().positive(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.TRANSFER),
  paymentReference: z.string().max(120).optional(),
  paidAt: z.string().datetime({ offset: true }).optional(),
});

async function guardSuper(reply: FastifyReply, userId: string): Promise<boolean> {
  try {
    await assertSuperAdmin(userId);
    return false;
  } catch (e: unknown) {
    const er = e as { status?: number; message?: string };
    if (er.status === 403 || er.message === "FORBIDDEN_SUPERADMIN") {
      await reply.code(403).send({ error: "Forbidden", code: "SUPERADMIN_ONLY" });
      return true;
    }
    throw e;
  }
}

/** Rutas de plataforma bajo `/admin` (SuperAdmin). */
export const billingModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);

  fastify.get("/plans", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const q = z.object({ includeInactive: z.enum(["true", "false"]).optional() }).parse(req.query ?? {});
    return reply.send(await listPlans(q.includeInactive === "true"));
  });

  fastify.post("/plans", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    return reply.code(201).send(await createPlan(planSchema.parse(req.body)));
  });

  fastify.patch("/plans/:id", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { id } = req.params as { id: string };
    const body = planSchema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body);
    return reply.send(await updatePlan(id, body));
  });

  fastify.get("/subscriptions", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const q = z.object({ status: z.nativeEnum(SubscriptionStatus).optional() }).parse(req.query ?? {});
    return reply.send(await listSubscriptions(q.status));
  });

  fastify.post("/farms/:farmId/subscription", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    const body = assignPlanSchema.parse(req.body);
    const sub = await assignPlan(farmId, body.planId, body);
    if (body.applyModules && Array.isArray(sub.plan?.features) && sub.plan.features.length) {
      await setFarmModules(farmId, sub.plan.features as string[]);
    }
    return reply.code(201).send(sub);
  });

  fastify.patch("/farms/:farmId/subscription/status", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    const body = statusSchema.parse(req.body);
    return reply.send(await setSubscriptionStatus(farmId, body.status, body.notes));
  });

  fastify.post("/farms/:farmId/subscription/renew", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { farmId } = req.params as { farmId: string };
    return reply.send(await renewSubscription(farmId));
  });

  fastify.get("/invoices", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const q = z.object({ status: z.nativeEnum(SubscriptionInvoiceStatus).optional() }).parse(req.query ?? {});
    return reply.send(await listInvoices(q.status));
  });

  fastify.post("/invoices/:id/pay", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    const { id } = req.params as { id: string };
    return reply.send(await payInvoice(id, payInvoiceSchema.parse(req.body)));
  });

  fastify.post("/billing/dunning", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    return reply.send(await runDunning());
  });

  /** Corre ya el ciclo de cobro (renovaciones, mora y suspensiones) que el programador hace solo. */
  fastify.post("/billing/run", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    return reply.send(await runBillingCycle());
  });

  fastify.get("/billing/payment-info", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    return reply.send(await getPaymentInfo());
  });

  fastify.put("/billing/payment-info", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    return reply.send(await setPaymentInfo(paymentInfoSchema.parse(req.body)));
  });

  fastify.get("/metrics", async (req, reply) => {
    if (await guardSuper(reply, req.claims!.sub)) return;
    return reply.send(await getPlatformMetrics());
  });
};

/** Lectura del plan por la propia granja, bajo `/farms/:farmId/subscription`. */
export const farmSubscriptionModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  fastify.get(
    "/:farmId/subscription",
    async (req: FastifyRequest<{ Params: { farmId: string } }>, reply: FastifyReply) => {
      const { farmId } = req.params;
      if (!(await assertTenant(reply, req.claims!, farmId))) return;
      const [data, paymentInfo] = await Promise.all([getFarmSubscription(farmId), getPaymentInfo()]);
      return reply.send({ ...data, paymentInfo });
    },
  );

  /** "Ya pagué": la granja informa el comprobante; el superadmin confirma el cobro. Solo administradores (route-permissions). */
  fastify.post(
    "/:farmId/subscription/invoices/:invoiceId/report",
    async (req: FastifyRequest<{ Params: { farmId: string; invoiceId: string } }>, reply: FastifyReply) => {
      const { farmId, invoiceId } = req.params;
      if (!(await assertTenant(reply, req.claims!, farmId))) return;
      return reply.send(await reportPayment(farmId, invoiceId, reportPaymentSchema.parse(req.body)));
    },
  );
};
