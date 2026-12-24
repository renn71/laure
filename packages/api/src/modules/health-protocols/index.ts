import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  prisma,
  BatchStatus,
  CycleStatus,
  HealthAnchor,
  HealthTargetType,
  TaskPriority,
  TaskType,
} from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertAdmin, assertTenant } from "../../core/route-authz.js";
import { AppError } from "../../core/errors.js";
import { csfVaccineWarning } from "../../lib/senasag.js";

// ── Esquemas ──────────────────────────────────────────────────────────────────

/** Hitos válidos según el tipo de animal al que se aplica el protocolo. */
const ANCHORS_BY_TARGET: Record<HealthTargetType, HealthAnchor[]> = {
  MOTHER: [
    HealthAnchor.DAYS_AFTER_SERVICE,
    HealthAnchor.DAYS_BEFORE_FARROW,
    HealthAnchor.DAYS_AFTER_FARROW,
    HealthAnchor.DAYS_AFTER_WEANING,
    HealthAnchor.EVERY_N_DAYS,
  ],
  BOAR: [HealthAnchor.EVERY_N_DAYS],
  BATCH: [HealthAnchor.BATCH_AGE_DAYS, HealthAnchor.EVERY_N_DAYS],
};

const protocolBase = z.object({
  name: z.string().min(2).max(120),
  targetType: z.nativeEnum(HealthTargetType),
  anchor: z.nativeEnum(HealthAnchor),
  offsetDays: z.number().int().min(0).max(1000),
  inventoryItemId: z.string().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  isActive: z.boolean().optional(),
});

const createSchema = protocolBase.superRefine((v, ctx) => {
  if (!ANCHORS_BY_TARGET[v.targetType].includes(v.anchor)) {
    ctx.addIssue({ code: "custom", path: ["anchor"], message: "El hito no aplica a ese tipo de animal" });
  }
  if (v.anchor === HealthAnchor.EVERY_N_DAYS && v.offsetDays < 1) {
    ctx.addIssue({ code: "custom", path: ["offsetDays"], message: "El intervalo debe ser de al menos 1 día" });
  }
});

const updateSchema = protocolBase.partial();

type FarmParams = { farmId: string };
type IdParams = { farmId: string; id: string };

// ── Rutas ─────────────────────────────────────────────────────────────────────

async function listHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const { farmId } = req.params;
  if (!(await assertTenant(reply, req.claims!, farmId))) return;
  return prisma.healthProtocol.findMany({ where: { farmId }, orderBy: [{ targetType: "asc" }, { name: "asc" }] });
}

async function assertItem(farmId: string, itemId?: string | null) {
  if (!itemId) return;
  const item = await prisma.inventoryItem.findFirst({ where: { id: itemId, farmId }, select: { id: true } });
  if (!item) throw new AppError(400, "Inventory item not found in this farm", "ITEM_NOT_FOUND");
}

async function createHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const { farmId } = req.params;
  if (!(await assertAdmin(reply, req.claims!, farmId))) return;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  await assertItem(farmId, parsed.data.inventoryItemId);
  const row = await prisma.healthProtocol.create({ data: { farmId, ...parsed.data } });
  const farm = await prisma.farm.findUniqueOrThrow({ where: { id: farmId }, select: { department: true } });
  const item = row.inventoryItemId ? await prisma.inventoryItem.findUnique({ where: { id: row.inventoryItemId }, select: { name: true } }) : null;
  return reply.code(201).send({ ...row, warning: csfVaccineWarning(farm.department, `${row.name} ${item?.name ?? ""}`) });
}

async function updateHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const { farmId, id } = req.params;
  if (!(await assertAdmin(reply, req.claims!, farmId))) return;
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ error: "Invalid input", details: parsed.error.flatten() });
  const existing = await prisma.healthProtocol.findFirst({ where: { id, farmId } });
  if (!existing) return reply.code(404).send({ error: "Not found" });

  const merged = { ...existing, ...parsed.data };
  const check = createSchema.safeParse(merged);
  if (!check.success) return reply.code(400).send({ error: "Invalid input", details: check.error.flatten() });
  await assertItem(farmId, parsed.data.inventoryItemId);
  return prisma.healthProtocol.update({ where: { id }, data: parsed.data });
}

async function deleteHandler(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
  const { farmId, id } = req.params;
  if (!(await assertAdmin(reply, req.claims!, farmId))) return;
  const existing = await prisma.healthProtocol.findFirst({ where: { id, farmId }, select: { id: true } });
  if (!existing) return reply.code(404).send({ error: "Not found" });
  await prisma.healthProtocol.delete({ where: { id } });
  return reply.code(204).send();
}

/**
 * Aplicaciones que vienen después de la ventana en la que ya se crean tareas: fechas calculadas con los protocolos
 * activos, para el calendario. No guarda nada. De un protocolo que se repite solo trae la próxima de cada animal o lote.
 */
async function upcomingHandler(req: FastifyRequest<{ Params: FarmParams }>, reply: FastifyReply) {
  const { farmId } = req.params;
  if (!(await assertTenant(reply, req.claims!, farmId))) return;
  const now = new Date();
  const window = { from: addDays(now, LOOKAHEAD_DAYS), to: addDays(now, UPCOMING_DAYS) };
  const protocols = await prisma.healthProtocol.findMany({ where: { farmId, isActive: true } });
  const rows = await Promise.all(
    protocols.map(async (p) =>
      (await collectDue(farmId, p, now, window))
        .filter((d) => d.due > window.from && d.due <= window.to)
        .map((d) => ({ protocolId: p.id, name: p.name, label: d.label, dueDate: d.due })),
    ),
  );
  return rows.flat().sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
}

export const healthProtocolsModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);
  fastify.get("/:farmId/health-protocols", listHandler);
  fastify.get("/:farmId/health-protocols/upcoming", upcomingHandler);
  fastify.post("/:farmId/health-protocols", createHandler);
  fastify.patch("/:farmId/health-protocols/:id", updateHandler);
  fastify.delete("/:farmId/health-protocols/:id", deleteHandler);
};

// ── Generación de tareas ──────────────────────────────────────────────────────

const DAY_MS = 86400000;
/** Se crea la tarea cuando faltan hasta N días para la fecha programada… */
const LOOKAHEAD_DAYS = 7;
/** …y mientras no haya pasado más de N días desde ella (después se considera omitida). */
const LOOKBEHIND_DAYS = 30;
/** Hasta dónde mira el calendario. */
const UPCOMING_DAYS = 90;

const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);

type Window = { from: Date; to: Date };
type Due = { due: Date; label: string; suffix: string; animalId?: string; batchId?: string };

/** Primer múltiplo del intervalo, contado desde `from`, que cae dentro de la ventana. */
function nextRecurring(from: Date, everyDays: number, window: Window): Date | null {
  const k = Math.max(1, Math.ceil((window.from.getTime() - from.getTime()) / (everyDays * DAY_MS)));
  const due = addDays(from, k * everyDays);
  return due <= window.to ? due : null;
}

async function collectDue(
  farmId: string,
  p: { targetType: HealthTargetType; anchor: HealthAnchor; offsetDays: number },
  now: Date,
  window: Window = { from: addDays(now, -LOOKBEHIND_DAYS), to: addDays(now, LOOKAHEAD_DAYS) },
): Promise<Due[]> {
  const out: Due[] = [];

  if (p.targetType === HealthTargetType.BATCH) {
    const batches = await prisma.animalBatch.findMany({
      where: { farmId, status: BatchStatus.ACTIVE, currentQuantity: { gt: 0 } },
      select: { id: true, code: true, entryDate: true },
    });
    for (const b of batches) {
      const due = p.anchor === HealthAnchor.BATCH_AGE_DAYS ? addDays(b.entryDate, p.offsetDays) : nextRecurring(b.entryDate, p.offsetDays, window);
      if (due) out.push({ due, label: `lote ${b.code}`, suffix: p.anchor === HealthAnchor.BATCH_AGE_DAYS ? "" : ` [${dayKey(due)}]`, batchId: b.id });
    }
    return out;
  }

  if (p.targetType === HealthTargetType.BOAR) {
    const boars = await prisma.animal.findMany({
      where: { farmId, type: "BOAR", status: "ALIVE" },
      select: { id: true, earTag: true, createdAt: true },
    });
    for (const b of boars) {
      const due = nextRecurring(b.createdAt, p.offsetDays, window);
      if (due) out.push({ due, label: `verraco ${b.earTag}`, suffix: ` [${dayKey(due)}]`, animalId: b.id });
    }
    return out;
  }

  // MOTHER
  if (p.anchor === HealthAnchor.EVERY_N_DAYS) {
    const mothers = await prisma.animal.findMany({
      where: { farmId, type: "MOTHER", status: "ALIVE" },
      select: { id: true, earTag: true, createdAt: true },
    });
    for (const m of mothers) {
      const due = nextRecurring(m.createdAt, p.offsetDays, window);
      if (due) out.push({ due, label: `madre ${m.earTag}`, suffix: ` [${dayKey(due)}]`, animalId: m.id });
    }
    return out;
  }

  const since = addDays(now, -90);
  const cycles = await prisma.reproductiveCycle.findMany({
    where: {
      farmId,
      mother: { status: "ALIVE" },
      ...(p.anchor === HealthAnchor.DAYS_AFTER_SERVICE || p.anchor === HealthAnchor.DAYS_BEFORE_FARROW
        ? { status: CycleStatus.GESTATING }
        : p.anchor === HealthAnchor.DAYS_AFTER_FARROW
          ? { status: { in: [CycleStatus.LACTATING, CycleStatus.WEANED] }, actualFarrowDate: { gte: since } }
          : { status: CycleStatus.WEANED, weaningDate: { gte: since } }),
    },
    select: {
      cycleNumber: true,
      motherAnimalId: true,
      serviceDate: true,
      expectedFarrowDate: true,
      actualFarrowDate: true,
      weaningDate: true,
      mother: { select: { earTag: true } },
    },
  });

  for (const c of cycles) {
    let due: Date | null = null;
    if (p.anchor === HealthAnchor.DAYS_AFTER_SERVICE && c.serviceDate) due = addDays(c.serviceDate, p.offsetDays);
    if (p.anchor === HealthAnchor.DAYS_BEFORE_FARROW && c.expectedFarrowDate) due = addDays(c.expectedFarrowDate, -p.offsetDays);
    if (p.anchor === HealthAnchor.DAYS_AFTER_FARROW && c.actualFarrowDate) due = addDays(c.actualFarrowDate, p.offsetDays);
    if (p.anchor === HealthAnchor.DAYS_AFTER_WEANING && c.weaningDate) due = addDays(c.weaningDate, p.offsetDays);
    if (due) out.push({ due, label: `madre ${c.mother.earTag}`, suffix: ` (ciclo ${c.cycleNumber})`, animalId: c.motherAnimalId });
  }
  return out;
}

/**
 * Convierte los protocolos activos de la granja en tareas de vacunación/tratamiento.
 * Una tarea por protocolo + animal/lote + ocasión; nunca se vuelve a crear aunque ya se haya completado.
 */
export async function generateHealthTasks(farmId: string): Promise<void> {
  const now = new Date();
  const protocols = await prisma.healthProtocol.findMany({ where: { farmId, isActive: true } });
  if (protocols.length === 0) return;

  const itemIds = protocols.map((p) => p.inventoryItemId).filter((x): x is string => !!x);
  const items = itemIds.length
    ? await prisma.inventoryItem.findMany({ where: { id: { in: itemIds } }, select: { id: true, name: true } })
    : [];
  const itemName = new Map(items.map((i) => [i.id, i.name]));

  for (const p of protocols) {
    const dues = await collectDue(farmId, p, now);
    for (const d of dues) {
      const t = d.due.getTime();
      if (t > now.getTime() + LOOKAHEAD_DAYS * DAY_MS || t < now.getTime() - LOOKBEHIND_DAYS * DAY_MS) continue;

      const title = `${p.name} — ${d.label}${d.suffix}`;
      const exists = await prisma.farmTask.findFirst({ where: { farmId, title }, select: { id: true } });
      if (exists) continue;

      const product = p.inventoryItemId ? itemName.get(p.inventoryItemId) : null;
      await prisma.farmTask.create({
        data: {
          farmId,
          title,
          description: [product ? `Producto: ${product}.` : null, p.notes].filter(Boolean).join(" ") || null,
          type: TaskType.VACCINATION,
          priority: t < now.getTime() ? TaskPriority.HIGH : TaskPriority.NORMAL,
          dueDate: d.due,
          animalId: d.animalId,
          batchId: d.batchId,
          inventoryItemId: p.inventoryItemId ?? null,
        },
      });
    }
  }
}
