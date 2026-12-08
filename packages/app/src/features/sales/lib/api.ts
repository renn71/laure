import { apiGet } from '@/common/lib/api-client';

export type SalesOrderStatus =
  | 'DRAFT'
  | 'CONFIRMED'
  | 'PARTIALLY_DISPATCHED'
  | 'DISPATCHED'
  | 'SETTLED'
  | 'CANCELLED';

export type SalesOrderRow = {
  id: string;
  status: SalesOrderStatus;
  plannedHeadCount: number;
  plannedDate: string | null;
  pricePerKgBob: number | null;
  customer: { id: string; name: string };
  environment: { id: string; code: string; name: string | null };
  executions: { id: string; status: 'DISPATCHED' | 'SETTLED'; farmHeadCount: number }[];
};

export type ReceivableRow = {
  id: string;
  installmentNumber: number;
  dueDate: string;
  amountBob: number;
  paidAmountBob: number;
  status: 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';
  saleExecution: { id: string; customer: { name: string } };
};

export const ORDER_STATUS_LABELS: Record<SalesOrderStatus, string> = {
  DRAFT: 'Borrador',
  CONFIRMED: 'Por despachar',
  PARTIALLY_DISPATCHED: 'Despacho parcial',
  DISPATCHED: 'Por liquidar',
  SETTLED: 'Liquidado',
  CANCELLED: 'Cancelado',
};

export function listSalesOrders(token: string, farmId: string): Promise<SalesOrderRow[]> {
  return apiGet(token, `/farms/${farmId}/sales-orders`);
}

export function listReceivables(token: string, farmId: string): Promise<ReceivableRow[]> {
  return apiGet(token, `/farms/${farmId}/sales/receivables`);
}
