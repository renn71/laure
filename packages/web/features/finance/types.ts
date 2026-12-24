export type PaymentTerms = "CASH" | "CREDIT";
export type PaymentMethod = "CASH" | "TRANSFER" | "CHECK" | "DEPOSIT" | "OTHER";
export type SupplierType = "FEED" | "MEDICINE" | "GENETICS" | "SERVICES" | "EQUIPMENT" | "TRANSPORT" | "OTHER";
export type PurchaseCategory = "FEED" | "MEDICINE" | "GENETICS" | "EQUIPMENT" | "SERVICES" | "OTHER";
export type PurchaseStatus = "DRAFT" | "RECEIVED" | "CANCELLED";
export type PayableStatus = "PENDING" | "PARTIAL" | "PAID" | "OVERDUE";
export type CashAccountType = "CASH" | "BANK";
export type CashDirection = "IN" | "OUT";
export type ExpenseType =
  | "PAYROLL" | "UTILITIES" | "TRANSPORT" | "MAINTENANCE" | "TAXES"
  | "RENT" | "FINANCIAL" | "VETERINARY" | "ADMIN" | "OTHER";

export const TERMS_LABELS: Record<PaymentTerms, string> = {
  CASH: "Contado",
  CREDIT: "Crédito",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  TRANSFER: "Transferencia",
  CHECK: "Cheque",
  DEPOSIT: "Depósito",
  OTHER: "Otro",
};

export const SUPPLIER_TYPE_LABELS: Record<SupplierType, string> = {
  FEED: "Alimento",
  MEDICINE: "Medicamentos",
  GENETICS: "Genética",
  SERVICES: "Servicios",
  EQUIPMENT: "Equipos",
  TRANSPORT: "Transporte",
  OTHER: "Otro",
};

export const PURCHASE_CATEGORY_LABELS: Record<PurchaseCategory, string> = {
  FEED: "Alimento",
  MEDICINE: "Medicamentos",
  GENETICS: "Genética",
  EQUIPMENT: "Equipos",
  SERVICES: "Servicios",
  OTHER: "Otro",
};

export const EXPENSE_TYPE_LABELS: Record<ExpenseType, string> = {
  PAYROLL: "Sueldos y jornales",
  UTILITIES: "Servicios básicos",
  TRANSPORT: "Transporte",
  MAINTENANCE: "Mantenimiento",
  TAXES: "Impuestos",
  RENT: "Alquileres",
  FINANCIAL: "Gastos financieros",
  VETERINARY: "Veterinaria",
  ADMIN: "Administrativos",
  OTHER: "Otros",
};

export const CASH_ACCOUNT_TYPE_LABELS: Record<CashAccountType, string> = {
  CASH: "Caja",
  BANK: "Banco",
};

export const CASH_SOURCE_LABELS: Record<string, string> = {
  SALE_PAYMENT: "Cobro de venta",
  PURCHASE_PAYMENT: "Pago a proveedor",
  EXPENSE: "Gasto",
  TRANSFER_IN: "Transferencia recibida",
  TRANSFER_OUT: "Transferencia enviada",
  ADJUSTMENT: "Ajuste",
  OTHER: "Otro",
};

export type Supplier = {
  id: string;
  name: string;
  legalName: string | null;
  nit: string | null;
  supplierType: SupplierType;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  defaultTerms: PaymentTerms;
  creditDays: number;
  notes: string | null;
  isActive: boolean;
};

export type PurchaseLine = {
  id: string;
  itemId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitCostBob: number;
  totalBob: number;
  bagWeightKg: number | null;
  item: { id: string; name: string; unit: string; category: string } | null;
};

export type PayableInstallment = {
  id: string;
  installmentNumber: number;
  dueDate: string;
  amountBob: number;
  paidAmountBob: number;
  status: PayableStatus;
  paidAt: string | null;
};

export type Purchase = {
  id: string;
  supplierId: string;
  category: PurchaseCategory;
  status: PurchaseStatus;
  documentNumber: string | null;
  invoiceNumber: string | null;
  invoiceAuthCode: string | null;
  purchasedAt: string;
  terms: PaymentTerms;
  creditDays: number;
  installmentCount: number;
  subtotalBob: number;
  discountBob: number;
  taxBob: number;
  totalBob: number;
  paidBob: number;
  appliesToStock: boolean;
  warehouseId?: string | null;
  warehouse?: { id: string; name: string } | null;
  notes: string | null;
  supplier: { id: string; name: string; supplierType: SupplierType };
  cashAccount: { id: string; name: string } | null;
  lines: PurchaseLine[];
  installments: PayableInstallment[];
  payments: { id: string; amountBob: number; paidAt: string; paymentMethod: PaymentMethod }[];
};

export type Expense = {
  id: string;
  type: ExpenseType;
  concept: string;
  amountBob: number;
  incurredAt: string;
  terms: PaymentTerms;
  isPaid: boolean;
  dueDate: string | null;
  paidAt: string | null;
  paymentMethod: PaymentMethod | null;
  documentRef: string | null;
  invoiceNumber: string | null;
  invoiceAuthCode: string | null;
  invoiceNit: string | null;
  invoiceName: string | null;
  notes: string | null;
  supplier: { id: string; name: string } | null;
  cashAccount: { id: string; name: string } | null;
  batch: { id: string; code: string } | null;
};

export type CashAccount = {
  id: string;
  name: string;
  type: CashAccountType;
  currency: string;
  bankName: string | null;
  accountNumber: string | null;
  openingBalanceBob: number;
  /** `null` si la persona no puede ver «Caja y bancos». */
  balanceBob: number | null;
  isDefault: boolean;
  isActive: boolean;
  notes: string | null;
};

export type CashMovement = {
  id: string;
  direction: CashDirection;
  source: string;
  amountBob: number;
  balanceAfterBob: number;
  concept: string;
  occurredAt: string;
  reference: string | null;
  cashAccount: { id: string; name: string; type: CashAccountType };
};

export type FinanceOverview = {
  month: { from: string; to: string };
  cashBob: number;
  receivableBob: number;
  payableBob: number;
  workingCapitalBob: number;
  revenueBob: number;
  expensesBob: number;
  cogsBob: number;
  netProfitBob: number;
  netMarginPct: number;
  headsSold: number;
};

export type ProfitAndLoss = {
  period: { from: string; to: string };
  revenue: { totalBob: number; headsSold: number; kgSold: number; avgPricePerKgBob: number };
  cogs: { foodCostBob: number; medicineCostBob: number; foodKg: number; totalBob: number };
  expenses: { totalBob: number; byType: Record<string, number> };
  purchases: { totalBob: number; byCategory: Record<string, number> };
  result: {
    grossProfitBob: number;
    netProfitBob: number;
    grossMarginPct: number;
    netMarginPct: number;
    costPerHeadBob: number;
    profitPerHeadBob: number;
  };
};

export type CashFlow = {
  period: { from: string; to: string };
  openingBalanceBob: number;
  inflowBob: number;
  outflowBob: number;
  netBob: number;
  closingBalanceBob: number;
  accounts: { id: string; name: string; type: CashAccountType; balanceBob: number }[];
  byDay: { date: string; inBob: number; outBob: number; netBob: number }[];
  bySource: Record<string, { inBob: number; outBob: number }>;
};

export type AgingTotals = {
  pendingBob: number;
  overdueBob: number;
  aging: { current: number; d1_30: number; d31_60: number; d61_90: number; d90plus: number };
};

export type PayableRow = {
  installmentId: string;
  purchaseId: string;
  supplierId: string;
  supplierName: string;
  documentRef: string | null;
  installmentNumber: number;
  dueDate: string;
  amountBob: number;
  paidAmountBob: number;
  pendingBob: number;
  daysOverdue: number;
  status: PayableStatus;
};

export type ReceivableAgingRow = {
  installmentId: string;
  saleExecutionId: string;
  customerId: string;
  customerName: string;
  installmentNumber: number;
  dueDate: string;
  amountBob: number;
  paidAmountBob: number;
  pendingBob: number;
  daysOverdue: number;
};

export type CustomerStatement = {
  customer: {
    id: string;
    name: string;
    nit: string | null;
    paymentTerms: PaymentTerms;
    creditLimitBob: number;
    creditTermDays: number;
  };
  period: { from: string; to: string };
  entries: {
    date: string;
    kind: "SALE" | "PAYMENT";
    concept: string;
    debitBob: number;
    creditBob: number;
    balanceBob: number;
  }[];
  totals: {
    totalSalesBob: number;
    totalPaidBob: number;
    balanceBob: number;
    availableCreditBob: number;
    overLimit: boolean;
  };
};
