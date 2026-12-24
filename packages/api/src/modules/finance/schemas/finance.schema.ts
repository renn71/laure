import { z } from "zod";
import {
  CashAccountType,
  CashDirection,
  ExpenseType,
  PaymentMethod,
  PaymentTerms,
  PurchaseCategory,
  SupplierType,
} from "@greeet/database";

// ── Proveedores ───────────────────────────────────────────────────────────────

export const createSupplierSchema = z.object({
  name: z.string().min(1).max(200),
  legalName: z.string().max(200).optional(),
  nit: z.string().max(50).optional(),
  supplierType: z.nativeEnum(SupplierType),
  contactName: z.string().max(200).optional(),
  phone: z.string().max(50).optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  defaultTerms: z.nativeEnum(PaymentTerms).default(PaymentTerms.CASH),
  creditDays: z.number().int().min(0).max(365).default(0),
  notes: z.string().max(1000).optional(),
});

export const updateSupplierSchema = createSupplierSchema.partial().extend({
  isActive: z.boolean().optional(),
});

// ── Cuentas de caja / banco ───────────────────────────────────────────────────

export const createCashAccountSchema = z.object({
  name: z.string().min(1).max(120),
  type: z.nativeEnum(CashAccountType),
  currency: z.string().length(3).default("BOB"),
  bankName: z.string().max(120).optional(),
  accountNumber: z.string().max(60).optional(),
  openingBalanceBob: z.number().default(0),
  isDefault: z.boolean().default(false),
  notes: z.string().max(500).optional(),
});

export const updateCashAccountSchema = createCashAccountSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const cashAdjustmentSchema = z.object({
  direction: z.nativeEnum(CashDirection),
  amountBob: z.number().positive(),
  concept: z.string().min(1).max(200),
  occurredAt: z.string().datetime({ offset: true }).optional(),
  reference: z.string().max(120).optional(),
});

export const cashTransferSchema = z.object({
  fromAccountId: z.string(),
  toAccountId: z.string(),
  amountBob: z.number().positive(),
  concept: z.string().min(1).max(200),
  occurredAt: z.string().datetime({ offset: true }).optional(),
  reference: z.string().max(120).optional(),
});

// ── Compras ───────────────────────────────────────────────────────────────────

export const purchaseLineSchema = z.object({
  itemId: z.string().optional(),
  description: z.string().min(1).max(300),
  quantity: z.number().positive(),
  unit: z.string().max(20).default("u"),
  unitCostBob: z.number().min(0),
  /** Kg por bolsa: si viene y la línea es de alimento, se generan bolsas. */
  bagWeightKg: z.number().positive().optional(),
  /** Medicamentos: lote y vencimiento que vienen en el envase. */
  lotNumber: z.string().trim().min(1).max(60).optional(),
  expiresAt: z.string().datetime({ offset: true }).optional(),
}).refine((l) => !l.lotNumber === !l.expiresAt, { message: "Indica el número de lote y su vencimiento", path: ["expiresAt"] });

export const createPurchaseSchema = z.object({
  supplierId: z.string(),
  category: z.nativeEnum(PurchaseCategory),
  purchasedAt: z.string().datetime({ offset: true }),
  documentNumber: z.string().max(80).optional(),
  invoiceNumber: z.string().max(80).optional(),
  /** Código de autorización / CUF de la factura (Libro de Compras). */
  invoiceAuthCode: z.string().max(120).optional(),
  /** Importes de la factura sin crédito fiscal (ICE, IEHD, tasas, exentos). */
  invoiceNonTaxableBob: z.number().min(0).default(0),
  terms: z.nativeEnum(PaymentTerms).default(PaymentTerms.CASH),
  creditDays: z.number().int().min(0).max(365).default(0),
  installmentCount: z.number().int().min(1).max(36).default(1),
  discountBob: z.number().min(0).default(0),
  taxBob: z.number().min(0).default(0),
  appliesToStock: z.boolean().default(true),
  /** Pedido al proveedor que todavía no llegó: no mueve stock ni dinero. */
  isOrder: z.boolean().default(false),
  /** Almacén donde ingresa la mercadería (sin valor: el almacén por defecto). */
  warehouseId: z.string().optional(),
  /** Contado: cuenta desde la que sale el dinero al recepcionar. */
  cashAccountId: z.string().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  notes: z.string().max(1000).optional(),
  lines: z.array(purchaseLineSchema).min(1),
});

export const receivePurchaseSchema = z.object({
  receivedAt: z.string().datetime({ offset: true }).optional(),
  warehouseId: z.string().optional(),
  cashAccountId: z.string().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  invoiceNumber: z.string().max(80).optional(),
  invoiceAuthCode: z.string().max(120).optional(),
  /** Solo lo que difiere del pedido o se conoce al recibir. */
  lines: z
    .array(
      z.object({
        id: z.string(),
        quantity: z.number().positive().optional(),
        unitCostBob: z.number().min(0).optional(),
        lotNumber: z.string().trim().min(1).max(60).optional(),
        expiresAt: z.string().datetime({ offset: true }).optional(),
      }),
    )
    .default([]),
});

/** Al editar, `null` borra el dato. */
const clearable = (max: number) => z.string().max(max).nullable().optional();

export const updatePurchaseSchema = createPurchaseSchema.partial().extend({
  documentNumber: clearable(80),
  invoiceNumber: clearable(80),
  invoiceAuthCode: clearable(120),
  notes: clearable(1000),
});

export const purchasePaymentSchema = z.object({
  amountBob: z.number().positive(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  paymentReference: z.string().max(120).optional(),
  paidAt: z.string().datetime({ offset: true }).optional(),
  installmentId: z.string().optional(),
  cashAccountId: z.string().optional(),
  notes: z.string().max(500).optional(),
});

// ── Gastos ────────────────────────────────────────────────────────────────────

export const createExpenseSchema = z.object({
  type: z.nativeEnum(ExpenseType),
  concept: z.string().min(1).max(200),
  amountBob: z.number().positive(),
  incurredAt: z.string().datetime({ offset: true }),
  supplierId: z.string().optional(),
  batchId: z.string().optional(),
  terms: z.nativeEnum(PaymentTerms).default(PaymentTerms.CASH),
  dueDate: z.string().datetime({ offset: true }).optional(),
  cashAccountId: z.string().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).optional(),
  documentRef: z.string().max(120).optional(),
  /** Factura recibida (Libro de Compras). */
  invoiceNumber: z.string().max(80).optional(),
  invoiceAuthCode: z.string().max(120).optional(),
  invoiceNit: z.string().max(20).optional(),
  invoiceName: z.string().max(200).optional(),
  invoiceNonTaxableBob: z.number().min(0).default(0),
  notes: z.string().max(1000).optional(),
});

export const updateExpenseSchema = createExpenseSchema.partial().extend({
  supplierId: z.string().nullable().optional(),
  documentRef: clearable(120),
  invoiceNumber: clearable(80),
  invoiceAuthCode: clearable(120),
  invoiceNit: clearable(20),
  invoiceName: clearable(200),
  notes: clearable(1000),
});

export const payExpenseSchema = z.object({
  cashAccountId: z.string().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  paidAt: z.string().datetime({ offset: true }).optional(),
  reference: z.string().max(120).optional(),
});

// ── Consultas ─────────────────────────────────────────────────────────────────

export const periodQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
});

export const listPurchasesQuerySchema = periodQuerySchema.extend({
  supplierId: z.string().optional(),
  category: z.nativeEnum(PurchaseCategory).optional(),
  terms: z.nativeEnum(PaymentTerms).optional(),
});

export const listExpensesQuerySchema = periodQuerySchema.extend({
  type: z.nativeEnum(ExpenseType).optional(),
  isPaid: z.enum(["true", "false"]).optional(),
});

export const cashMovementsQuerySchema = periodQuerySchema.extend({
  cashAccountId: z.string().optional(),
  direction: z.nativeEnum(CashDirection).optional(),
});

// ── Contabilidad ──────────────────────────────────────────────────────────────

export const periodParamsQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
});

export const optionalPeriodQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

export const createSalesInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(40),
  authCode: z.string().max(120).optional(),
  issuedAt: z.string().datetime({ offset: true }),
  buyerNit: z.string().trim().min(1).max(20),
  buyerComplement: z.string().max(5).optional(),
  buyerName: z.string().trim().min(1).max(200),
  totalBob: z.number().positive(),
  discountBob: z.number().min(0).default(0),
  nonTaxableBob: z.number().min(0).default(0),
  customerId: z.string().optional(),
  saleExecutionId: z.string().optional(),
  animalSaleId: z.string().optional(),
  notes: z.string().max(500).optional(),
});

export const voidSalesInvoiceSchema = z.object({ reason: z.string().trim().min(3).max(300) });

export const closePeriodSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  notes: z.string().max(500).optional(),
});

export const reopenPeriodSchema = closePeriodSchema.extend({ reason: z.string().trim().min(3).max(300) });
