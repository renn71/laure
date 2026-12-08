import { z } from "zod";
import {
  AllocationMode,
  BatchWeightTier,
  CustomerType,
  PaymentMethod,
  PaymentStructure,
  PaymentTrigger,
  PricingMode,
  SalesOrderStatus,
} from "@greeet/database";

export const createCustomerSchema = z.object({
  name: z.string().min(1).max(200),
  legalName: z.string().max(200).optional(),
  nit: z.string().max(50).optional(),
  customerType: z.nativeEnum(CustomerType),
  contactName: z.string().max(200).optional(),
  phone: z.string().max(50).optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  department: z.string().max(100).optional(),
  senasagCode: z.string().max(100).optional(),
  ownerName: z.string().max(200).optional(),
  senasagRegistered: z.boolean().optional(),
  notes: z.string().max(1000).optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const manualLineSchema = z.object({
  batchId: z.string(),
  plannedHeadCount: z.number().int().positive(),
});

export const createSalesOrderSchema = z.object({
  customerId: z.string(),
  destinationCustomerId: z.string().optional(),
  environmentId: z.string(),
  plannedHeadCount: z.number().int().positive(),
  allocationMode: z.nativeEnum(AllocationMode).default(AllocationMode.AUTO_FIFO_ENV),
  weightTier: z.nativeEnum(BatchWeightTier).optional(),
  minAvgWeightKg: z.number().positive().optional(),
  pricingMode: z.nativeEnum(PricingMode).default(PricingMode.LIVE_WEIGHT),
  pricePerKgBob: z.number().positive().optional(),
  pricePerHeadBob: z.number().positive().optional(),
  plannedTotalAmountBob: z.number().positive().optional(),
  plannedAvgWeightKg: z.number().positive().optional(),
  plannedDate: z.string().datetime({ offset: true }).optional(),
  paymentTrigger: z.nativeEnum(PaymentTrigger).default(PaymentTrigger.ON_SLAUGHTERHOUSE_WEIGHT),
  paymentStructure: z.nativeEnum(PaymentStructure).default(PaymentStructure.SINGLE),
  installmentCount: z.number().int().min(2).max(24).optional(),
  installmentPlanNotes: z.string().max(500).optional(),
  marketReferencePriceBob: z.number().positive().optional(),
  negotiationNotes: z.string().max(1000).optional(),
  notes: z.string().max(1000).optional(),
  manualLines: z.array(manualLineSchema).optional(),
});

export const updateSalesOrderSchema = createSalesOrderSchema.partial();

export const costReferenceQuerySchema = z.object({
  environmentId: z.string(),
  plannedHeadCount: z.coerce.number().int().positive(),
  allocationMode: z.nativeEnum(AllocationMode).default(AllocationMode.AUTO_FIFO_ENV),
  weightTier: z.nativeEnum(BatchWeightTier).optional(),
  minAvgWeightKg: z.coerce.number().positive().optional(),
  pricePerKgBob: z.coerce.number().positive().optional(),
  plannedAvgWeightKg: z.coerce.number().positive().optional(),
  /** JSON: [{ "batchId": "...", "plannedHeadCount": n }] — solo con allocationMode MANUAL_BATCHES. */
  manualLines: z
    .string()
    .optional()
    .transform((s, ctx) => {
      if (!s) return undefined;
      try {
        return manualLineSchema.array().parse(JSON.parse(s));
      } catch {
        ctx.addIssue({ code: "custom", message: "manualLines must be valid JSON" });
        return z.NEVER;
      }
    }),
});

export const weighRecordSchema = z.object({
  weightKg: z.number().positive(),
});

export const gmaGuideSchema = z.object({
  guideNumber: z.string().min(1).max(50),
  internalGuideNumber: z.string().max(50).optional(),
  issuedAt: z.string().datetime({ offset: true }),
  validUntilAt: z.string().datetime({ offset: true }),
  applicantName: z.string().min(1).max(200),
  applicantCi: z.string().min(1).max(50),
  originFarmName: z.string().min(1).max(200),
  originSenasagCode: z.string().max(100).optional(),
  originLocation: z.string().max(300).optional(),
  originOwnerName: z.string().max(200).optional(),
  destinationName: z.string().min(1).max(200),
  destinationSenasagCode: z.string().max(100).optional(),
  destinationLocation: z.string().max(300).optional(),
  destinationOwnerName: z.string().max(200).optional(),
  vehiclePlate: z.string().min(1).max(20),
  rtaNumber: z.string().max(50).optional(),
  driverName: z.string().max(200).optional(),
  driverCi: z.string().max(50).optional(),
  countUnder6Male: z.number().int().nonnegative().default(0),
  countUnder6Female: z.number().int().nonnegative().default(0),
  count7to24: z.number().int().nonnegative().default(0),
  countOver24: z.number().int().nonnegative().default(0),
  totalSwine: z.number().int().positive(),
  issuedByName: z.string().max(200).optional(),
  localOfficeName: z.string().max(200).optional(),
  localOfficeCode: z.string().max(50).optional(),
  notes: z.string().max(500).optional(),
});

export const dispatchSchema = z.object({
  executedAt: z.string().datetime({ offset: true }),
  headCount: z.number().int().positive(),
  avgWeightKg: z.number().positive(),
  shrinkPct: z.number().min(0).max(50).default(5),
  transferFormRef: z.string().max(100).optional(),
  notes: z.string().max(1000).optional(),
  gmaGuide: gmaGuideSchema,
  lineHeadCounts: z.array(z.object({
    batchId: z.string(),
    headCount: z.number().int().positive(),
  })).optional(),
});

export const settlementSchema = z.object({
  settledAt: z.string().datetime({ offset: true }),
  slaughterhouseGrossWeightKg: z.number().positive(),
  shrinkPct: z.number().min(0).max(50).default(0),
  officialPricePerKgBob: z.number().positive().optional(),
  settlementNotes: z.string().max(1000).optional(),
  verifiedBy: z.string().max(200).optional(),
  installmentDueDates: z.array(z.string().datetime({ offset: true })).optional(),
});

export const voidExecutionSchema = z.object({
  reason: z.string().trim().min(3, "Indica el motivo").max(300),
});

export const recordPaymentSchema = z.object({
  amountBob: z.number().positive(),
  paymentMethod: z.nativeEnum(PaymentMethod),
  paymentReference: z.string().max(100).optional(),
  paidAt: z.string().datetime({ offset: true }).optional(),
  installmentId: z.string().optional(),
  /** Cuenta de caja/banco donde ingresa el cobro; por defecto la predeterminada. */
  cashAccountId: z.string().optional(),
  notes: z.string().max(500).optional(),
});

export const listSalesOrdersQuerySchema = z.object({
  status: z.nativeEnum(SalesOrderStatus).optional(),
});

export const batchMarginQuerySchema = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
});
