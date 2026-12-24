import { assertPeriodOpen } from "./accounting.service.js";
import {
  prisma,
  CashDirection,
  CashSource,
  PaymentTerms,
  Prisma,
  type PaymentMethod,
} from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type {
  createExpenseSchema,
  updateExpenseSchema,
  payExpenseSchema,
  listExpensesQuerySchema,
} from "../schemas/finance.schema.js";
import { periodRange, postCashMovement, resolveCashAccountId } from "./cash.service.js";

const expenseInclude = {
  supplier: { select: { id: true, name: true } },
  cashAccount: { select: { id: true, name: true } },
  batch: { select: { id: true, code: true } },
} as const;

export async function listExpenses(farmId: string, q: z.infer<typeof listExpensesQuerySchema>) {
  const where: Prisma.ExpenseWhereInput = { farmId };
  if (q.from || q.to) {
    const { start, end } = periodRange(q.from, q.to);
    where.incurredAt = { gte: start, lte: end };
  }
  if (q.type) where.type = q.type;
  if (q.isPaid) where.isPaid = q.isPaid === "true";

  return prisma.expense.findMany({
    where,
    include: expenseInclude,
    orderBy: { incurredAt: "desc" },
    take: 500,
  });
}

export async function getExpense(farmId: string, id: string) {
  const expense = await prisma.expense.findFirst({ where: { id, farmId }, include: expenseInclude });
  if (!expense) throw new AppError(404, "Gasto no encontrado", "EXPENSE_NOT_FOUND");
  return expense;
}

/** Proveedor y lote deben ser de esta granja: si no, el gasto mostraría datos de otra empresa. */
async function assertExpenseRefs(farmId: string, refs: { supplierId?: string | null; batchId?: string | null }) {
  if (refs.supplierId && !(await prisma.supplier.findFirst({ where: { id: refs.supplierId, farmId }, select: { id: true } }))) {
    throw new AppError(400, "El proveedor no pertenece a esta granja", "INVALID_REFERENCE");
  }
  if (refs.batchId && !(await prisma.animalBatch.findFirst({ where: { id: refs.batchId, farmId }, select: { id: true } }))) {
    throw new AppError(400, "El lote no pertenece a esta granja", "INVALID_REFERENCE");
  }
}

/** Contado: descuenta caja al instante. Crédito: queda como cuenta por pagar. */
export async function createExpense(farmId: string, body: z.infer<typeof createExpenseSchema>, userId: string) {
  const isCash = body.terms === PaymentTerms.CASH;
  const incurredAt = new Date(body.incurredAt);
  await assertExpenseRefs(farmId, body);

  return prisma.$transaction(async (tx) => {
    await assertPeriodOpen(tx, farmId, incurredAt);
    const cashAccountId = isCash ? await resolveCashAccountId(tx, farmId, body.cashAccountId) : null;

    const expense = await tx.expense.create({
      data: {
        farmId,
        supplierId: body.supplierId,
        batchId: body.batchId,
        cashAccountId,
        type: body.type,
        concept: body.concept,
        amountBob: body.amountBob,
        incurredAt,
        terms: body.terms,
        isPaid: isCash,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        paidAt: isCash ? incurredAt : null,
        paymentMethod: body.paymentMethod,
        documentRef: body.documentRef,
        invoiceNumber: body.invoiceNumber,
        invoiceAuthCode: body.invoiceAuthCode,
        invoiceNit: body.invoiceNit,
        invoiceName: body.invoiceName,
        invoiceNonTaxableBob: body.invoiceNonTaxableBob,
        notes: body.notes,
        createdById: userId,
      },
    });

    if (isCash) {
      await postCashMovement(tx, {
        farmId,
        cashAccountId,
        direction: CashDirection.OUT,
        source: CashSource.EXPENSE,
        amountBob: body.amountBob,
        concept: body.concept,
        occurredAt: incurredAt,
        expenseId: expense.id,
        paymentMethod: (body.paymentMethod ?? null) as PaymentMethod | null,
        reference: body.documentRef,
        createdById: userId,
      });
    }

    return tx.expense.findUniqueOrThrow({ where: { id: expense.id }, include: expenseInclude });
  });
}

export async function updateExpense(farmId: string, id: string, body: z.infer<typeof updateExpenseSchema>) {
  const expense = await prisma.expense.findFirst({ where: { id, farmId } });
  if (!expense) throw new AppError(404, "Gasto no encontrado", "EXPENSE_NOT_FOUND");
  await assertPeriodOpen(prisma, farmId, expense.incurredAt, body.incurredAt ? new Date(body.incurredAt) : null);
  await assertExpenseRefs(farmId, body);
  // Los datos de la factura (Libro de Compras) se pueden completar aunque el gasto ya esté pagado.
  const invoiceData = {
    invoiceNumber: body.invoiceNumber,
    invoiceAuthCode: body.invoiceAuthCode,
    invoiceNit: body.invoiceNit,
    invoiceName: body.invoiceName,
    invoiceNonTaxableBob: body.invoiceNonTaxableBob,
    notes: body.notes,
  };
  if (expense.isPaid) {
    const other = (["type", "concept", "amountBob", "supplierId", "batchId", "documentRef", "incurredAt", "dueDate"] as const).some(
      (k) => body[k] !== undefined,
    );
    if (other) throw new AppError(409, "El gasto ya fue pagado; solo se pueden completar los datos de la factura", "EXPENSE_PAID");
    return prisma.expense.update({ where: { id }, data: invoiceData, include: expenseInclude });
  }

  return prisma.expense.update({
    where: { id },
    data: {
      ...invoiceData,
      type: body.type,
      concept: body.concept,
      amountBob: body.amountBob,
      supplierId: body.supplierId,
      batchId: body.batchId,
      documentRef: body.documentRef,
      notes: body.notes,
      ...(body.incurredAt ? { incurredAt: new Date(body.incurredAt) } : {}),
      ...(body.dueDate ? { dueDate: new Date(body.dueDate) } : {}),
    },
    include: expenseInclude,
  });
}

export async function payExpense(
  farmId: string,
  id: string,
  body: z.infer<typeof payExpenseSchema>,
  userId: string,
) {
  const expense = await prisma.expense.findFirst({ where: { id, farmId } });
  if (!expense) throw new AppError(404, "Gasto no encontrado", "EXPENSE_NOT_FOUND");
  if (expense.isPaid) throw new AppError(409, "El gasto ya está pagado", "EXPENSE_ALREADY_PAID");
  const paidAt = body.paidAt ? new Date(body.paidAt) : new Date();

  return prisma.$transaction(async (tx) => {
    const cashAccountId = await resolveCashAccountId(tx, farmId, body.cashAccountId);
    await postCashMovement(tx, {
      farmId,
      cashAccountId,
      direction: CashDirection.OUT,
      source: CashSource.EXPENSE,
      amountBob: Number(expense.amountBob),
      concept: expense.concept,
      occurredAt: paidAt,
      expenseId: expense.id,
      paymentMethod: body.paymentMethod as PaymentMethod,
      reference: body.reference ?? expense.documentRef,
      createdById: userId,
    });
    return tx.expense.update({
      where: { id },
      data: { isPaid: true, paidAt, cashAccountId, paymentMethod: body.paymentMethod },
      include: expenseInclude,
    });
  });
}

export async function deleteExpense(farmId: string, id: string) {
  const expense = await prisma.expense.findFirst({ where: { id, farmId } });
  if (!expense) throw new AppError(404, "Gasto no encontrado", "EXPENSE_NOT_FOUND");
  if (expense.isPaid) throw new AppError(409, "El gasto ya fue pagado; anúlalo con un ajuste de caja", "EXPENSE_PAID");
  await assertPeriodOpen(prisma, farmId, expense.incurredAt);
  await prisma.expense.delete({ where: { id } });
  return { ok: true };
}
