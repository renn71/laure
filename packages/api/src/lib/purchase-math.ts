import { AppError } from "../core/errors.js";

const round2 = (n: number) => Math.round(n * 100) / 100;

export function computeTotals(lines: Array<{ quantity: number; unitCostBob: number }>, discountBob: number, taxBob: number) {
  const subtotalBob = round2(lines.reduce((acc, l) => acc + l.quantity * l.unitCostBob, 0));
  const totalBob = round2(subtotalBob - discountBob + taxBob);
  if (totalBob < 0) throw new AppError(400, "El descuento supera el total de la compra", "INVALID_TOTAL");
  return { subtotalBob, totalBob };
}

export function buildInstallments(total: number, count: number, from: Date, creditDays: number) {
  const base = round2(total / count);
  return Array.from({ length: count }, (_, i) => {
    const dueDate = new Date(from);
    // La primera cuota vence a `creditDays`; las siguientes, cada 30 días.
    dueDate.setDate(dueDate.getDate() + creditDays + i * 30);
    const amountBob = i === count - 1 ? round2(total - base * (count - 1)) : base;
    return { installmentNumber: i + 1, dueDate, amountBob };
  });
}
