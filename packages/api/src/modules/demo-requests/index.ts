import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { DemoRequestStatus, prisma } from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertSuperAdmin } from "../../core/authz.js";
import { AppError } from "../../core/errors.js";
import { RateLimiter, clientIp } from "../../plugins/security.js";

const HERD_SIZES = ["1-50", "51-200", "201-500", "500+"] as const;

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(6).max(30),
  farmName: z.string().trim().min(2).max(160),
  city: z.string().trim().max(80).optional(),
  herdSize: z.enum(HERD_SIZES).optional(),
  message: z.string().trim().max(1000).optional(),
  /** Campo trampa: los humanos no lo ven; si viene con valor es un bot. */
  website: z.string().optional(),
});

const updateSchema = z.object({
  status: z.nativeEnum(DemoRequestStatus).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

/** Solicitudes por IP: suficiente para un formulario de contacto. */
const demoByIp = new RateLimiter(5, 60 * 60_000);

/** Formulario público de la landing, bajo `/public`. */
export const publicDemoRequestsModule: FastifyPluginAsync = async (fastify) => {
  fastify.post("/demo-requests", async (req, reply) => {
    const ip = clientIp(req);
    const wait = demoByIp.hit(ip);
    if (wait > 0) throw new AppError(429, "Ya recibimos tus solicitudes. Te contactaremos pronto.", "RATE_LIMITED");

    const { website, ...data } = createSchema.parse(req.body);
    // Al bot se le responde igual que a un humano para no darle pistas.
    if (website) return reply.code(201).send({ ok: true });

    await prisma.demoRequest.create({
      data: { ...data, email: data.email.toLowerCase(), ip },
    });
    return reply.code(201).send({ ok: true });
  });
};

/** Gestión de solicitudes por el SuperAdmin, bajo `/admin`. */
export const adminDemoRequestsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  fastify.addHook("preHandler", async (req) => {
    try {
      await assertSuperAdmin(req.claims!.sub);
    } catch {
      throw new AppError(403, "Forbidden", "SUPERADMIN_ONLY");
    }
  });

  fastify.get("/demo-requests", async (req) => {
    const q = z.object({ status: z.nativeEnum(DemoRequestStatus).optional() }).parse(req.query ?? {});
    const [items, counts] = await Promise.all([
      prisma.demoRequest.findMany({
        where: q.status ? { status: q.status } : undefined,
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.demoRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return {
      items,
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
    };
  });

  fastify.patch("/demo-requests/:id", async (req) => {
    const { id } = req.params as { id: string };
    const body = updateSchema.parse(req.body);
    const current = await prisma.demoRequest.findUnique({ where: { id } });
    if (!current) throw new AppError(404, "Solicitud no encontrada", "NOT_FOUND");
    return prisma.demoRequest.update({
      where: { id },
      data: {
        ...body,
        // Primera vez que sale de "Nueva": queda registrada la fecha de contacto.
        contactedAt:
          body.status && body.status !== DemoRequestStatus.NEW && !current.contactedAt ? new Date() : undefined,
      },
    });
  });
};
