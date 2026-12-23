import type { FastifyInstance } from "fastify";
import { prisma } from "@greeet/database";

/**
 * Segunda barrera entre granjas: si el cuerpo de una petición apunta a un registro (cliente, lote, almacén…) de otra
 * granja, se rechaza antes de llegar al módulo. Cada servicio ya valida lo suyo; esto cubre lo que un módulo nuevo olvide.
 */
type Finder = (ids: string[], farmId: string) => Promise<number>;

/** Cuenta los registros que existen pero son de otra granja (los inexistentes los explica mejor cada módulo). */
const foreign = (delegate: { count(args: { where: object }): Promise<number> }): Finder => (ids, farmId) =>
  delegate.count({ where: { id: { in: ids }, farmId: { not: farmId } } });

const OWNERS: Record<string, Finder> = {
  animal: foreign(prisma.animal),
  batch: foreign(prisma.animalBatch),
  cycle: foreign(prisma.reproductiveCycle),
  serviceGroup: foreign(prisma.serviceGroup),
  pen: foreign(prisma.pen),
  barn: foreign(prisma.barn),
  environment: foreign(prisma.environment),
  customer: foreign(prisma.customer),
  supplier: foreign(prisma.supplier),
  warehouse: foreign(prisma.warehouse),
  item: foreign(prisma.inventoryItem),
  lot: foreign(prisma.inventoryLot),
  bag: foreign(prisma.foodBag),
  account: foreign(prisma.cashAccount),
  purchase: foreign(prisma.purchase),
  expense: foreign(prisma.expense),
  order: foreign(prisma.salesOrder),
  execution: foreign(prisma.saleExecution),
  sale: foreign(prisma.animalSale),
  observation: foreign(prisma.observation),
  movement: foreign(prisma.inventoryMovement),
  role: foreign(prisma.role),
  dam: foreign(prisma.animal),
  sire: foreign(prisma.animal),
};

/** `sourceBatchId` → batch, `penIds` → pen, `toWarehouseId` → warehouse. Lo que no se reconoce, null. */
export function refOwner(field: string): string | null {
  const m = /^(.*?)Ids?$/.exec(field);
  if (!m || !m[1]) return null;
  const words = m[1].replace(/([A-Z])/g, " $1").trim().split(" ").map((w) => w.toLowerCase());
  const last = words[words.length - 1];
  const pair = words.length > 1 ? words[words.length - 2] + last[0].toUpperCase() + last.slice(1) : null;
  if (pair && pair in OWNERS) return pair;
  return last in OWNERS ? last : null;
}

/** Junta las referencias del cuerpo por tipo de registro, a cualquier profundidad razonable. */
export function collectRefs(body: unknown): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const add = (owner: string, v: unknown) => {
    if (typeof v !== "string" || !v || v.length > 64) return;
    if (!out.has(owner)) out.set(owner, new Set());
    out.get(owner)!.add(v);
  };
  const walk = (node: unknown, depth: number) => {
    if (depth > 8 || node === null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((n) => walk(n, depth + 1));
    for (const [key, value] of Object.entries(node)) {
      const owner = refOwner(key);
      if (owner) (Array.isArray(value) ? value : [value]).forEach((v) => add(owner, v));
      walk(value, depth + 1);
    }
  };
  walk(body, 0);
  return out;
}

const WRITE = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export async function registerFarmRefs(app: FastifyInstance): Promise<void> {
  app.addHook("preHandler", async (request, reply) => {
    if (!WRITE.has(request.method) || !request.body || typeof request.body !== "object") return;
    const farmId = (request.params as { farmId?: string } | undefined)?.farmId;
    if (!farmId || !request.claims) return;
    const refs = [...collectRefs(request.body)];
    const counts = await Promise.all(refs.map(([owner, ids]) => OWNERS[owner]([...ids], farmId)));
    if (counts.some((n) => n > 0)) {
      console.warn(`[security] referencia a otra granja user=${request.claims.sub} ruta=${request.method} ${request.routeOptions.url}`);
      return reply.code(400).send({ error: "Uno de los datos elegidos no pertenece a esta granja", code: "INVALID_REFERENCE" });
    }
  });
}
