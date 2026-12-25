import {
  prisma,
  CashDirection,
  PayableStatus,
  PaymentInstallmentStatus,
  PurchaseStatus,
  SaleSettlementStatus,
} from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { consumptionCostSelect, costOfConsumptions } from "../../../lib/food-cost.js";
import { periodRange } from "./cash.service.js";

const round2 = (n: number) => Number(n.toFixed(2));

/**
 * Estado de resultados del periodo (base devengada):
 * ingresos por ventas liquidadas/despachadas − costo de insumos consumidos − gastos.
 */
export async function getProfitAndLoss(farmId: string, from?: string, to?: string) {
  const { start, end } = periodRange(from, to);
  const range = { gte: start, lte: end };

  const [executions, purchases, expenses, foodConsumptions, medicineMovements] = await Promise.all([
    prisma.saleExecution.findMany({
      where: { farmId, executedAt: range },
      select: {
        id: true,
        executedAt: true,
        estimatedAmountBob: true,
        farmHeadCount: true,
        farmNetWeightKg: true,
        settlement: { select: { status: true, finalAmountBob: true, slaughterhouseNetWeightKg: true } },
      },
    }),
    prisma.purchase.findMany({
      where: { farmId, purchasedAt: range, status: PurchaseStatus.RECEIVED },
      select: { category: true, totalBob: true },
    }),
    prisma.expense.findMany({
      where: { farmId, incurredAt: range },
      select: { type: true, amountBob: true },
    }),
    prisma.foodConsumption.findMany({
      where: { farmId, recordedAt: range },
      select: consumptionCostSelect,
    }),
    prisma.inventoryMovement.findMany({
      where: {
        farmId,
        recordedAt: range,
        voidedAt: null,
        type: { in: ["EXIT", "ANIMAL_TREATMENT", "BATCH_TREATMENT"] },
        item: { category: "MEDICINE" },
        // Las salidas que anulan una compra no son consumo.
        NOT: { notes: { startsWith: "Anulación" } },
      },
      select: { quantity: true, unitCostBob: true, itemId: true },
    }),
  ]);

  // Costo unitario promedio de cada insumo a partir de las entradas registradas.
  const itemIds = [
    ...new Set([
      ...medicineMovements.map((m) => m.itemId),
    ]),
  ];
  const avgCosts = new Map<string, number>();
  if (itemIds.length > 0) {
    const ins = await prisma.inventoryMovement.groupBy({
      by: ["itemId"],
      where: { farmId, itemId: { in: itemIds }, type: "ENTRY", voidedAt: null, unitCostBob: { not: null } },
      _avg: { unitCostBob: true },
    });
    for (const row of ins) avgCosts.set(row.itemId, Number(row._avg.unitCostBob ?? 0));
  }

  const cullSales = await prisma.animalSale.aggregate({ where: { farmId, soldAt: range }, _sum: { amountBob: true }, _count: true });
  const cullSalesBob = round2(Number(cullSales._sum.amountBob ?? 0));
  const revenueBob = round2(cullSalesBob +
    executions.reduce(
      (acc, e) =>
        acc +
        Number(e.settlement && e.settlement.status === SaleSettlementStatus.CONFIRMED
          ? e.settlement.finalAmountBob
          : e.estimatedAmountBob),
      0,
    ),
  );
  const headsSold = executions.reduce((a, e) => a + e.farmHeadCount, 0);
  const kgSold = round2(
    executions.reduce(
      (a, e) => a + (e.settlement?.slaughterhouseNetWeightKg ?? e.farmNetWeightKg),
      0,
    ),
  );

  // El costo de entrada es por unidad del insumo (bolsa, kg…); se convierte a Bs/kg con el peso de cada bolsa.
  const foodCost = await costOfConsumptions(farmId, foodConsumptions);
  const foodKg = round2(foodCost.foodKg);
  const foodCostBob = round2(foodCost.foodCostBob);
  const medicineCostBob = round2(
    medicineMovements.reduce(
      (a, m) => a + Math.abs(m.quantity) * Number(m.unitCostBob ?? avgCosts.get(m.itemId) ?? 0),
      0,
    ),
  );

  const expensesByType = expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.type] = round2((acc[e.type] ?? 0) + Number(e.amountBob));
    return acc;
  }, {});
  const totalExpensesBob = round2(expenses.reduce((a, e) => a + Number(e.amountBob), 0));

  const purchasesByCategory = purchases.reduce<Record<string, number>>((acc, p) => {
    acc[p.category] = round2((acc[p.category] ?? 0) + Number(p.totalBob));
    return acc;
  }, {});

  const cogsBob = round2(foodCostBob + medicineCostBob);
  const grossProfitBob = round2(revenueBob - cogsBob);
  const netProfitBob = round2(grossProfitBob - totalExpensesBob);

  return {
    period: { from: start, to: end },
    revenue: {
      totalBob: revenueBob,
      headsSold,
      kgSold,
      avgPricePerKgBob: kgSold > 0 ? round2((revenueBob - cullSalesBob) / kgSold) : 0,
      cullSalesBob,
      cullHeadsSold: cullSales._count,
    },
    cogs: { foodCostBob, medicineCostBob, foodKg, totalBob: cogsBob },
    expenses: { totalBob: totalExpensesBob, byType: expensesByType },
    purchases: { totalBob: round2(purchases.reduce((a, p) => a + Number(p.totalBob), 0)), byCategory: purchasesByCategory },
    result: {
      grossProfitBob,
      netProfitBob,
      grossMarginPct: revenueBob > 0 ? round2((grossProfitBob / revenueBob) * 100) : 0,
      netMarginPct: revenueBob > 0 ? round2((netProfitBob / revenueBob) * 100) : 0,
      costPerHeadBob: headsSold > 0 ? round2((cogsBob + totalExpensesBob) / headsSold) : 0,
      profitPerHeadBob: headsSold > 0 ? round2(netProfitBob / headsSold) : 0,
    },
  };
}

/** Flujo de caja real del periodo, agrupado por día y por origen. */
export async function getCashFlow(farmId: string, from?: string, to?: string) {
  const { start, end } = periodRange(from, to);

  const [accounts, movements, openingIn, openingOut] = await Promise.all([
    prisma.cashAccount.findMany({ where: { farmId, isActive: true }, orderBy: { name: "asc" } }),
    prisma.cashMovement.findMany({
      where: { farmId, occurredAt: { gte: start, lte: end } },
      orderBy: { occurredAt: "asc" },
      select: { direction: true, source: true, amountBob: true, occurredAt: true, concept: true, cashAccountId: true },
    }),
    prisma.cashMovement.aggregate({
      where: { farmId, occurredAt: { lt: start }, direction: CashDirection.IN },
      _sum: { amountBob: true },
    }),
    prisma.cashMovement.aggregate({
      where: { farmId, occurredAt: { lt: start }, direction: CashDirection.OUT },
      _sum: { amountBob: true },
    }),
  ]);

  const openingBase = accounts.reduce((a, acc) => a + Number(acc.openingBalanceBob), 0);
  const openingBalanceBob = round2(
    openingBase + Number(openingIn._sum.amountBob ?? 0) - Number(openingOut._sum.amountBob ?? 0),
  );

  const byDay = new Map<string, { date: string; inBob: number; outBob: number; netBob: number }>();
  const bySource: Record<string, { inBob: number; outBob: number }> = {};
  let inflowBob = 0;
  let outflowBob = 0;

  for (const m of movements) {
    const key = m.occurredAt.toISOString().slice(0, 10);
    const row = byDay.get(key) ?? { date: key, inBob: 0, outBob: 0, netBob: 0 };
    const src = (bySource[m.source] ??= { inBob: 0, outBob: 0 });
    if (m.direction === CashDirection.IN) {
      row.inBob = round2(row.inBob + Number(m.amountBob));
      src.inBob = round2(src.inBob + Number(m.amountBob));
      inflowBob += Number(m.amountBob);
    } else {
      row.outBob = round2(row.outBob + Number(m.amountBob));
      src.outBob = round2(src.outBob + Number(m.amountBob));
      outflowBob += Number(m.amountBob);
    }
    row.netBob = round2(row.inBob - row.outBob);
    byDay.set(key, row);
  }

  return {
    period: { from: start, to: end },
    openingBalanceBob,
    inflowBob: round2(inflowBob),
    outflowBob: round2(outflowBob),
    netBob: round2(inflowBob - outflowBob),
    closingBalanceBob: round2(openingBalanceBob + inflowBob - outflowBob),
    accounts: accounts.map((a) => ({ id: a.id, name: a.name, type: a.type, balanceBob: a.balanceBob })),
    byDay: [...byDay.values()],
    bySource,
  };
}

/** Cobranzas pendientes con antigüedad de saldo. */
export async function getReceivablesAging(farmId: string) {
  const installments = await prisma.salePaymentInstallment.findMany({
    where: { status: { not: PaymentInstallmentStatus.PAID }, saleExecution: { farmId } },
    include: {
      saleExecution: {
        select: { id: true, executedAt: true, customer: { select: { id: true, name: true, creditLimitBob: true } } },
      },
    },
    orderBy: { dueDate: "asc" },
  });

  const today = new Date();
  const buckets = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 };
  const byCustomer = new Map<string, { customerId: string; customerName: string; pendingBob: number; overdueBob: number }>();

  const rows = installments.map((i) => {
    const pendingBob = round2(Number(i.amountBob) - Number(i.paidAmountBob));
    const daysOverdue = Math.floor((today.getTime() - i.dueDate.getTime()) / 86_400_000);
    if (daysOverdue <= 0) buckets.current += pendingBob;
    else if (daysOverdue <= 30) buckets.d1_30 += pendingBob;
    else if (daysOverdue <= 60) buckets.d31_60 += pendingBob;
    else if (daysOverdue <= 90) buckets.d61_90 += pendingBob;
    else buckets.d90plus += pendingBob;

    const c = i.saleExecution.customer;
    const agg = byCustomer.get(c.id) ?? { customerId: c.id, customerName: c.name, pendingBob: 0, overdueBob: 0 };
    agg.pendingBob = round2(agg.pendingBob + pendingBob);
    if (daysOverdue > 0) agg.overdueBob = round2(agg.overdueBob + pendingBob);
    byCustomer.set(c.id, agg);

    return {
      installmentId: i.id,
      saleExecutionId: i.saleExecutionId,
      customerId: c.id,
      customerName: c.name,
      installmentNumber: i.installmentNumber,
      dueDate: i.dueDate,
      amountBob: i.amountBob,
      paidAmountBob: i.paidAmountBob,
      pendingBob,
      daysOverdue: Math.max(0, daysOverdue),
    };
  });

  return {
    rows,
    byCustomer: [...byCustomer.values()].sort((a, b) => b.pendingBob - a.pendingBob),
    totals: {
      pendingBob: round2(rows.reduce((a, r) => a + r.pendingBob, 0)),
      overdueBob: round2(rows.filter((r) => r.daysOverdue > 0).reduce((a, r) => a + r.pendingBob, 0)),
      aging: {
        current: round2(buckets.current),
        d1_30: round2(buckets.d1_30),
        d31_60: round2(buckets.d31_60),
        d61_90: round2(buckets.d61_90),
        d90plus: round2(buckets.d90plus),
      },
    },
  };
}

/** Estado de cuenta de un cliente: ventas, pagos y saldo. */
export async function getCustomerStatement(farmId: string, customerId: string, from?: string, to?: string) {
  const customer = await prisma.customer.findFirst({ where: { id: customerId, farmId } });
  if (!customer) throw new AppError(404, "Cliente no encontrado", "CUSTOMER_NOT_FOUND");
  const { start, end } = periodRange(from ?? "2000-01-01", to);

  const executions = await prisma.saleExecution.findMany({
    where: { farmId, customerId, executedAt: { gte: start, lte: end } },
    include: {
      settlement: true,
      installments: { orderBy: { installmentNumber: "asc" } },
      paymentRecords: { orderBy: { paidAt: "asc" } },
    },
    orderBy: { executedAt: "asc" },
  });

  type Entry = { date: Date; kind: "SALE" | "PAYMENT"; concept: string; debitBob: number; creditBob: number; balanceBob: number };
  const entries: Entry[] = [];
  let balance = 0;

  for (const e of executions) {
    const amount = Number(
      e.settlement && e.settlement.status === SaleSettlementStatus.CONFIRMED
        ? e.settlement.finalAmountBob
        : e.estimatedAmountBob,
    );
    balance = round2(balance + amount);
    entries.push({
      date: e.executedAt,
      kind: "SALE",
      concept: `Despacho ${e.farmHeadCount} cabezas — ${round2(e.farmNetWeightKg)} kg`,
      debitBob: round2(amount),
      creditBob: 0,
      balanceBob: balance,
    });
    for (const p of e.paymentRecords) {
      balance = round2(balance - Number(p.amountBob));
      entries.push({
        date: p.paidAt,
        kind: "PAYMENT",
        concept: `Pago ${p.paymentMethod}${p.paymentReference ? ` · ${p.paymentReference}` : ""}`,
        debitBob: 0,
        creditBob: round2(Number(p.amountBob)),
        balanceBob: balance,
      });
    }
  }
  entries.sort((a, b) => a.date.getTime() - b.date.getTime());

  const totalSalesBob = round2(entries.filter((e) => e.kind === "SALE").reduce((a, e) => a + e.debitBob, 0));
  const totalPaidBob = round2(entries.filter((e) => e.kind === "PAYMENT").reduce((a, e) => a + e.creditBob, 0));
  const balanceBob = round2(totalSalesBob - totalPaidBob);

  return {
    customer: {
      id: customer.id,
      name: customer.name,
      nit: customer.nit,
      paymentTerms: customer.paymentTerms,
      creditLimitBob: customer.creditLimitBob,
      creditTermDays: customer.creditTermDays,
    },
    period: { from: start, to: end },
    entries,
    totals: {
      totalSalesBob,
      totalPaidBob,
      balanceBob,
      availableCreditBob: round2(Math.max(0, Number(customer.creditLimitBob) - balanceBob)),
      overLimit: Number(customer.creditLimitBob) > 0 && balanceBob > Number(customer.creditLimitBob),
    },
  };
}

/** Situación crediticia usada al confirmar un pedido a crédito. */
export async function getCustomerCredit(farmId: string, customerId: string) {
  const customer = await prisma.customer.findFirst({ where: { id: customerId, farmId } });
  if (!customer) throw new AppError(404, "Cliente no encontrado", "CUSTOMER_NOT_FOUND");

  const [pending, overdue] = await Promise.all([
    prisma.salePaymentInstallment.aggregate({
      where: { saleExecution: { farmId, customerId }, status: { not: PaymentInstallmentStatus.PAID } },
      _sum: { amountBob: true, paidAmountBob: true },
    }),
    prisma.salePaymentInstallment.count({
      where: {
        saleExecution: { farmId, customerId },
        status: { not: PaymentInstallmentStatus.PAID },
        dueDate: { lt: new Date() },
      },
    }),
  ]);

  const outstandingBob = round2(Number(pending._sum.amountBob ?? 0) - Number(pending._sum.paidAmountBob ?? 0));
  return {
    customerId,
    paymentTerms: customer.paymentTerms,
    creditLimitBob: Number(customer.creditLimitBob),
    creditTermDays: customer.creditTermDays,
    outstandingBob,
    availableCreditBob: round2(Math.max(0, Number(customer.creditLimitBob) - outstandingBob)),
    overdueInstallments: overdue,
    blocked: Number(customer.creditLimitBob) > 0 && outstandingBob >= Number(customer.creditLimitBob),
  };
}

/** Tarjetas financieras del dashboard. */
export async function getFinanceOverview(farmId: string) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [pnl, accounts, payables, receivables] = await Promise.all([
    getProfitAndLoss(farmId, monthStart.toISOString(), now.toISOString()),
    prisma.cashAccount.findMany({ where: { farmId, isActive: true }, select: { balanceBob: true } }),
    prisma.payableInstallment.aggregate({
      where: { farmId, status: { not: PayableStatus.PAID } },
      _sum: { amountBob: true, paidAmountBob: true },
    }),
    prisma.salePaymentInstallment.aggregate({
      where: { saleExecution: { farmId }, status: { not: PaymentInstallmentStatus.PAID } },
      _sum: { amountBob: true, paidAmountBob: true },
    }),
  ]);

  const payableBob = round2(Number(payables._sum.amountBob ?? 0) - Number(payables._sum.paidAmountBob ?? 0));
  const receivableBob = round2(Number(receivables._sum.amountBob ?? 0) - Number(receivables._sum.paidAmountBob ?? 0));
  const cashBob = round2(accounts.reduce((a, c) => a + Number(c.balanceBob), 0));

  return {
    month: { from: monthStart, to: now },
    cashBob,
    receivableBob,
    payableBob,
    workingCapitalBob: round2(cashBob + receivableBob - payableBob),
    revenueBob: pnl.revenue.totalBob,
    expensesBob: pnl.expenses.totalBob,
    cogsBob: pnl.cogs.totalBob,
    netProfitBob: pnl.result.netProfitBob,
    netMarginPct: pnl.result.netMarginPct,
    headsSold: pnl.revenue.headsSold,
  };
}
