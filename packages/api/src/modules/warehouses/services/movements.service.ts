import { prisma, MovementType, Prisma } from "@greeet/database";
import type { z } from "zod";
import type { listMovementsQuerySchema } from "../schemas/warehouses.schema.js";

export const movementInclude = {
  item: { select: { id: true, name: true, unit: true, category: true } },
  animal: { select: { id: true, earTag: true } },
  batch: { select: { id: true, code: true } },
  user: { select: { id: true, firstName: true, lastName: true } },
  warehouse: { select: { id: true, name: true } },
  targetWarehouse: { select: { id: true, name: true } },
  transfer: { select: { id: true, number: true, status: true } },
  count: { select: { id: true, number: true } },
} as const;

/** Tipos que suman stock al almacén del movimiento. ADJUSTMENT fija el saldo; el resto resta. */
export const INCOMING_TYPES: MovementType[] = [MovementType.ENTRY, MovementType.TRANSFER_IN];

type Query = z.infer<typeof listMovementsQuerySchema>;

function buildWhere(farmId: string, q: Query): Prisma.InventoryMovementWhereInput {
  const where: Prisma.InventoryMovementWhereInput = { farmId };
  if (q.warehouseId) where.warehouseId = q.warehouseId;
  if (q.itemId) where.itemId = q.itemId;
  if (q.type) where.type = q.type;
  if (q.from || q.to) {
    where.recordedAt = {
      ...(q.from ? { gte: new Date(`${q.from}T00:00:00.000Z`) } : {}),
      ...(q.to ? { lte: new Date(`${q.to}T23:59:59.999Z`) } : {}),
    };
  }
  return where;
}

const ORDER = [{ recordedAt: "desc" as const }, { createdAt: "desc" as const }];

/** Kardex paginado. Cada movimiento afecta a un solo almacén (`warehouseId`); las transferencias son OUT + IN. */
export async function listMovements(farmId: string, q: Query) {
  const where = buildWhere(farmId, q);
  const pageSize = q.pageSize ?? 50;
  const page = q.page ?? 1;
  const [items, total] = await Promise.all([
    prisma.inventoryMovement.findMany({ where, include: movementInclude, orderBy: ORDER, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.inventoryMovement.count({ where }),
  ]);
  return { items, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

const TYPE_LABELS: Record<MovementType, string> = {
  ENTRY: "Entrada",
  EXIT: "Salida",
  ANIMAL_TREATMENT: "Tratamiento",
  BATCH_TREATMENT: "Tratamiento lote",
  ADJUSTMENT: "Ajuste",
  DISCARD: "Descarte",
  TRANSFER_OUT: "Transferencia (salida)",
  TRANSFER_IN: "Transferencia (entrada)",
};

function csvCell(v: unknown): string {
  if (v == null) return "";
  const s = String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Kardex completo (con los mismos filtros) en CSV, hasta 20 000 filas. */
export async function exportMovementsCsv(farmId: string, q: Query): Promise<string> {
  const rows = await prisma.inventoryMovement.findMany({
    where: buildWhere(farmId, q),
    include: movementInclude,
    orderBy: ORDER,
    take: 20_000,
  });
  const header = [
    "Fecha", "Insumo", "Unidad", "Tipo", "Almacén", "Contraparte", "Entrada", "Salida", "Saldo almacén",
    "Costo unitario (Bs)", "Animal", "Lote", "Transferencia", "Conteo", "Diagnóstico", "Notas", "Usuario", "Anulado",
  ];
  const lines = rows.map((m) => {
    const incoming = INCOMING_TYPES.includes(m.type);
    const isAdjust = m.type === MovementType.ADJUSTMENT;
    return [
      m.recordedAt.toISOString(),
      m.item.name,
      m.item.unit,
      TYPE_LABELS[m.type],
      m.warehouse?.name ?? "",
      m.targetWarehouse?.name ?? "",
      incoming ? m.quantity : "",
      !incoming && !isAdjust ? m.quantity : "",
      m.balanceAfter ?? (isAdjust ? m.quantity : ""),
      m.unitCostBob ?? "",
      m.animal?.earTag ?? "",
      m.batch?.code ?? "",
      m.transfer ? `T-${m.transfer.number}` : "",
      m.count ? `C-${m.count.number}` : "",
      m.diagnosis ?? "",
      m.notes ?? "",
      m.user ? `${m.user.firstName} ${m.user.lastName}` : "",
      m.voidedAt ? "Sí" : "",
    ].map(csvCell).join(",");
  });
  // BOM para que Excel abra bien los acentos.
  return "﻿" + [header.join(","), ...lines].join("\r\n");
}
