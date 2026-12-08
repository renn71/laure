import { assertPeriodOpen } from "./accounting.service.js";
import {
  prisma,
  CashDirection,
  CashSource,
  Prisma,
  CashAccountType,
  type PaymentMethod,
} from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type {
  createCashAccountSchema,
  updateCashAccountSchema,
  cashAdjustmentSchema,
  cashTransferSchema,
  cashMovementsQuerySchema,
} from "../schemas/finance.schema.js";

type DbTx = Prisma.TransactionClient;

export function periodRange(from?: string, to?: string) {
  const end = to ? new Date(to) : new Date();
  const start = from ? new Date(from) : new Date(end.getFullYear(), end.getMonth(), 1);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError(400, "Rango de fechas inválido", "INVALID_PERIOD");
  }
  // `to` sin hora se interpreta como fin del día.
  if (to && to.length <= 10) end.setHours(23, 59, 59, 999);
  return { start, end };
}

export async function listCashAccounts(farmId: string) {
  return prisma.cashAccount.findMany({
    where: { farmId },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}

export async function getCashAccount(farmId: string, id: string) {
  const account = await prisma.cashAccount.findFirst({
    where: { id, farmId },
    include: { movements: { orderBy: { occurredAt: "desc" }, take: 50 } },
  });
  if (!account) throw new AppError(404, "Cuenta no encontrada", "CASH_ACCOUNT_NOT_FOUND");
  return account;
}

export async function createCashAccount(farmId: string, body: z.infer<typeof createCashAccountSchema>) {
  return prisma.$transaction(async (tx) => {
    if (body.isDefault) {
      await tx.cashAccount.updateMany({ where: { farmId, isDefault: true }, data: { isDefault: false } });
    }
    return tx.cashAccount.create({
      data: {
        farmId,
        name: body.name,
        type: body.type as CashAccountType,
        currency: body.currency,
        bankName: body.bankName,
        accountNumber: body.accountNumber,
        openingBalanceBob: body.openingBalanceBob,
        balanceBob: body.openingBalanceBob,
        isDefault: body.isDefault,
        notes: body.notes,
      },
    });
  });
}

export async function updateCashAccount(
  farmId: string,
  id: string,
  body: z.infer<typeof updateCashAccountSchema>,
) {
  const existing = await prisma.cashAccount.findFirst({ where: { id, farmId } });
  if (!existing) throw new AppError(404, "Cuenta no encontrada", "CASH_ACCOUNT_NOT_FOUND");
  return prisma.$transaction(async (tx) => {
    if (body.isDefault) {
      await tx.cashAccount.updateMany({ where: { farmId, isDefault: true }, data: { isDefault: false } });
    }
    const { openingBalanceBob, ...rest } = body;
    return tx.cashAccount.update({
      where: { id },
      data: {
        ...rest,
        ...(openingBalanceBob !== undefined
          ? {
              openingBalanceBob,
              balanceBob: Number(existing.balanceBob) - Number(existing.openingBalanceBob) + openingBalanceBob,
            }
          : {}),
      },
    });
  });
}

export async function deleteCashAccount(farmId: string, id: string) {
  const account = await prisma.cashAccount.findFirst({
    where: { id, farmId },
    include: { _count: { select: { movements: true } } },
  });
  if (!account) throw new AppError(404, "Cuenta no encontrada", "CASH_ACCOUNT_NOT_FOUND");
  if (account._count.movements > 0) {
    // Con historial contable la cuenta se archiva, nunca se borra.
    return prisma.cashAccount.update({ where: { id }, data: { isActive: false } });
  }
  await prisma.cashAccount.delete({ where: { id } });
  return { ok: true };
}

/** Cuenta destino por defecto para asientos automáticos (venta, compra, gasto). */
export async function resolveCashAccountId(
  tx: DbTx,
  farmId: string,
  preferredId?: string | null,
): Promise<string | null> {
  if (preferredId) {
    const found = await tx.cashAccount.findFirst({ where: { id: preferredId, farmId } });
    if (!found) throw new AppError(404, "Cuenta de caja no encontrada", "CASH_ACCOUNT_NOT_FOUND");
    return found.id;
  }
  const fallback = await tx.cashAccount.findFirst({
    where: { farmId, isActive: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
  if (fallback) return fallback.id;
  // Sin cuentas los cobros y pagos quedarían fuera de la caja: se crea la caja general de la granja.
  const created = await tx.cashAccount.create({
    data: { farmId, name: "Caja general", type: CashAccountType.CASH, isDefault: true, notes: "Creada automáticamente al registrar el primer movimiento" },
  });
  return created.id;
}

export type LedgerEntry = {
  farmId: string;
  cashAccountId: string | null;
  direction: CashDirection;
  source: CashSource;
  amountBob: number;
  concept: string;
  occurredAt?: Date;
  purchaseId?: string;
  expenseId?: string;
  salePaymentId?: string;
  transferGroupId?: string;
  paymentMethod?: PaymentMethod | null;
  reference?: string | null;
  createdById?: string | null;
};

/**
 * Asienta un movimiento y actualiza el saldo de la cuenta en la misma transacción.
 * Sin cuenta configurada el asiento se omite (la granja aún no lleva caja).
 */
export async function postCashMovement(tx: DbTx, entry: LedgerEntry) {
  if (!entry.cashAccountId) return null;
  await assertPeriodOpen(tx, entry.farmId, entry.occurredAt ?? new Date());
  const account = await tx.cashAccount.findUnique({ where: { id: entry.cashAccountId } });
  if (!account || account.farmId !== entry.farmId) {
    throw new AppError(404, "Cuenta de caja no encontrada", "CASH_ACCOUNT_NOT_FOUND");
  }
  const delta = Number((entry.direction === CashDirection.IN ? entry.amountBob : -entry.amountBob).toFixed(2));
  // Incremento atómico: dos cobros simultáneos no se pisan el saldo.
  const updated = await tx.cashAccount.update({ where: { id: account.id }, data: { balanceBob: { increment: delta } }, select: { balanceBob: true } });
  const balanceAfterBob = Number(updated.balanceBob.toFixed(2));

  const movement = await tx.cashMovement.create({
    data: {
      farmId: entry.farmId,
      cashAccountId: account.id,
      direction: entry.direction,
      source: entry.source,
      amountBob: entry.amountBob,
      balanceAfterBob,
      concept: entry.concept,
      occurredAt: entry.occurredAt ?? new Date(),
      purchaseId: entry.purchaseId,
      expenseId: entry.expenseId,
      salePaymentId: entry.salePaymentId,
      transferGroupId: entry.transferGroupId,
      paymentMethod: entry.paymentMethod ?? undefined,
      reference: entry.reference ?? undefined,
      createdById: entry.createdById ?? undefined,
    },
  });
  return movement;
}

export async function listCashMovements(farmId: string, q: z.infer<typeof cashMovementsQuerySchema>) {
  const { start, end } = periodRange(q.from, q.to);
  return prisma.cashMovement.findMany({
    where: {
      farmId,
      occurredAt: { gte: start, lte: end },
      ...(q.cashAccountId ? { cashAccountId: q.cashAccountId } : {}),
      ...(q.direction ? { direction: q.direction } : {}),
    },
    include: { cashAccount: { select: { id: true, name: true, type: true } } },
    orderBy: { occurredAt: "desc" },
    take: 500,
  });
}

export async function createAdjustment(
  farmId: string,
  accountId: string,
  body: z.infer<typeof cashAdjustmentSchema>,
  userId: string,
) {
  return prisma.$transaction(async (tx) =>
    postCashMovement(tx, {
      farmId,
      cashAccountId: accountId,
      direction: body.direction,
      source: CashSource.ADJUSTMENT,
      amountBob: body.amountBob,
      concept: body.concept,
      occurredAt: body.occurredAt ? new Date(body.occurredAt) : new Date(),
      reference: body.reference,
      createdById: userId,
    }),
  );
}

export async function transferBetweenAccounts(
  farmId: string,
  body: z.infer<typeof cashTransferSchema>,
  userId: string,
) {
  if (body.fromAccountId === body.toAccountId) {
    throw new AppError(400, "Las cuentas de origen y destino deben ser distintas", "SAME_ACCOUNT");
  }
  const occurredAt = body.occurredAt ? new Date(body.occurredAt) : new Date();
  const transferGroupId = `tr_${Date.now().toString(36)}`;

  return prisma.$transaction(async (tx) => {
    const out = await postCashMovement(tx, {
      farmId,
      cashAccountId: body.fromAccountId,
      direction: CashDirection.OUT,
      source: CashSource.TRANSFER_OUT,
      amountBob: body.amountBob,
      concept: body.concept,
      occurredAt,
      transferGroupId,
      reference: body.reference,
      createdById: userId,
    });
    const inbound = await postCashMovement(tx, {
      farmId,
      cashAccountId: body.toAccountId,
      direction: CashDirection.IN,
      source: CashSource.TRANSFER_IN,
      amountBob: body.amountBob,
      concept: body.concept,
      occurredAt,
      transferGroupId,
      reference: body.reference,
      createdById: userId,
    });
    return { out, in: inbound, transferGroupId };
  });
}
