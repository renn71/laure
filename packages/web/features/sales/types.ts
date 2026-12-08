export type CustomerType = "FRIGORIFICO" | "TRADER" | "DIRECT" | "EXPORT" | "OTHER";
export type SalesOrderStatus = "DRAFT" | "CONFIRMED" | "PARTIALLY_DISPATCHED" | "DISPATCHED" | "SETTLED" | "CANCELLED";
export type AllocationMode = "AUTO_FIFO_ENV" | "MANUAL_BATCHES" | "ASSIGN_AT_EXECUTE";
export type PricingMode = "LIVE_WEIGHT" | "CARCASS_WEIGHT" | "PER_HEAD" | "FIXED_TOTAL";
export type PaymentTrigger = "ON_DISPATCH" | "ON_SLAUGHTERHOUSE_WEIGHT" | "ON_DELIVERY" | "CUSTOM";
export type PaymentStructure = "SINGLE" | "INSTALLMENTS";
export type PaymentMethod = "CASH" | "TRANSFER" | "CHECK" | "DEPOSIT" | "OTHER";
export type PaymentInstallmentStatus = "PENDING" | "PARTIAL" | "PAID" | "OVERDUE";
export type SaleExecutionStatus = "DISPATCHED" | "SETTLED";

export type Customer = {
  id: string;
  farmId: string;
  name: string;
  legalName: string | null;
  nit: string | null;
  customerType: CustomerType;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  department: string | null;
  senasagCode: string | null;
  ownerName: string | null;
  senasagRegistered: boolean;
  notes: string | null;
  isActive: boolean;
};

export type SalesOrderLine = {
  id: string;
  batchId: string;
  plannedHeadCount: number;
  batch: { id: string; code: string; currentQuantity: number };
};

export type SalesOrder = {
  id: string;
  customerId: string;
  destinationCustomerId: string | null;
  environmentId: string;
  status: SalesOrderStatus;
  allocationMode: AllocationMode;
  pricingMode: PricingMode;
  pricePerKgBob: number | null;
  pricePerHeadBob: number | null;
  plannedTotalAmountBob: number | null;
  plannedHeadCount: number;
  plannedAvgWeightKg: number | null;
  plannedDate: string | null;
  paymentTrigger: PaymentTrigger;
  paymentStructure: PaymentStructure;
  installmentCount: number | null;
  marketReferencePriceBob: number | null;
  negotiationNotes: string | null;
  notes: string | null;
  customer: { id: string; name: string; customerType: CustomerType };
  destinationCustomer: { id: string; name: string; customerType: CustomerType } | null;
  environment: { id: string; code: string; name: string | null; type: string };
  lines: SalesOrderLine[];
  executions: { id: string; status: SaleExecutionStatus; executedAt: string; farmHeadCount: number }[];
};

export type CostReference = {
  lines: Array<{
    batchId: string;
    batchCode: string;
    headCount: number;
    avgWeightKg: number | null;
    foodKg: number;
    foodCostBob: number;
    medicineUnits: number;
    medicineCostBob: number;
    totalCostBob: number;
    costPerHeadBob: number | null;
    missingUnitCosts: boolean;
  }>;
  totals: {
    headCount: number;
    foodCostBob: number;
    medicineCostBob: number;
    expenseCostBob?: number;
    originCostBob?: number;
    totalCostBob: number;
    costPerHeadBob: number | null;
    costPerKgBob: number | null;
    estimatedWeightKg: number | null;
    missingUnitCosts: boolean;
  };
  marginPreview: {
    pricePerKgBob: number;
    estimatedRevenueBob: number;
    estimatedMarginBob: number;
    marginPerHeadBob: number | null;
  } | null;
  allocationWarning?: {
    requestedHeadCount: number;
    availableHeadCount: number;
    shortfallHeadCount: number;
  } | null;
};

export type SaleExecution = {
  id: string;
  status: SaleExecutionStatus;
  executedAt: string;
  farmHeadCount: number;
  farmTotalWeightKg: number;
  farmAvgWeightKg: number;
  farmNetWeightKg: number;
  estimatedAmountBob: number;
  customer: { id: string; name: string };
  salesOrder: { id: string; plannedHeadCount: number; paymentTrigger: PaymentTrigger; paymentStructure: PaymentStructure; installmentCount: number | null };
  settlement: {
    id: string;
    status: string;
    finalAmountBob: number;
    slaughterhouseNetWeightKg: number;
    weightDifferenceKg: number | null;
  } | null;
  installments: Array<{
    id: string;
    installmentNumber: number;
    dueDate: string;
    amountBob: number;
    paidAmountBob: number;
    status: PaymentInstallmentStatus;
  }>;
};

export type ReceivableRow = {
  id: string;
  installmentNumber: number;
  dueDate: string;
  amountBob: number;
  paidAmountBob: number;
  status: PaymentInstallmentStatus;
  saleExecution: { id: string; customer: { name: string } };
};

export type BatchMarginRow = {
  id: string;
  revenueBob: number;
  foodCostBob: number;
  medicineCostBob: number;
  marginBob: number;
  marginPerHeadBob: number | null;
  computedAt: string;
  batch: { code: string };
  saleExecutionLine: { saleExecution: { customer: { name: string }; executedAt: string } };
};

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  FRIGORIFICO: "Frigorífico / Matadero",
  TRADER: "Comerciante",
  DIRECT: "Cliente directo",
  EXPORT: "Exportación",
  OTHER: "Otro",
};

export const ORDER_STATUS_LABELS: Record<SalesOrderStatus, string> = {
  DRAFT: "Borrador",
  CONFIRMED: "Confirmado",
  PARTIALLY_DISPATCHED: "Despacho parcial",
  DISPATCHED: "Despachado",
  SETTLED: "Liquidado",
  CANCELLED: "Cancelado",
};

export const PRICING_MODE_LABELS: Record<PricingMode, string> = {
  LIVE_WEIGHT: "Bs/kg peso vivo",
  CARCASS_WEIGHT: "Bs/kg carcasa",
  PER_HEAD: "Bs/cabeza",
  FIXED_TOTAL: "Monto fijo",
};

export const PAYMENT_TRIGGER_LABELS: Record<PaymentTrigger, string> = {
  ON_DISPATCH: "Al despachar",
  ON_SLAUGHTERHOUSE_WEIGHT: "Al pesar en matadero",
  ON_DELIVERY: "Al llegar al matadero",
  CUSTOM: "Fechas acordadas",
};

export const INSTALLMENT_STATUS_LABELS: Record<PaymentInstallmentStatus, string> = {
  PENDING: "Pendiente",
  PARTIAL: "Parcial",
  PAID: "Pagado",
  OVERDUE: "Vencido",
};

export type SaleGmaGuide = {
  guideNumber: string;
  internalGuideNumber: string | null;
  issuedAt: string;
  validUntilAt: string;
  applicantName: string;
  applicantCi: string;
  originFarmName: string;
  originSenasagCode: string | null;
  originLocation: string | null;
  destinationName: string;
  destinationSenasagCode: string | null;
  destinationLocation: string | null;
  vehiclePlate: string;
  driverName: string | null;
  driverCi: string | null;
  totalSwine: number;
};

export type SaleExecutionDetail = SaleExecution & {
  gmaGuide: SaleGmaGuide | null;
  lines: Array<{ id: string; headCount: number; netWeightKg: number; amountBob: number; batch: { id: string; code: string }; costSnapshot?: { marginBob: number } | null }>;
  paymentRecords: Array<{ id: string; amountBob: number; paymentMethod: PaymentMethod; paymentReference: string | null; paidAt: string }>;
};
