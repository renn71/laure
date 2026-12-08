DO $$ BEGIN CREATE TYPE "SalesInvoiceStatus" AS ENUM ('VALID', 'VOIDED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "expenses" ADD COLUMN IF NOT EXISTS "invoice_auth_code" TEXT,
ADD COLUMN IF NOT EXISTS "invoice_name" TEXT,
ADD COLUMN IF NOT EXISTS "invoice_nit" TEXT,
ADD COLUMN IF NOT EXISTS "invoice_non_taxable_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "invoice_number" TEXT;

ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "invoice_auth_code" TEXT,
ADD COLUMN IF NOT EXISTS "invoice_non_taxable_bob" DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "sales_invoices" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "customer_id" TEXT,
    "sale_execution_id" TEXT,
    "animal_sale_id" TEXT,
    "invoice_number" TEXT NOT NULL,
    "auth_code" TEXT,
    "issued_at" TIMESTAMP(3) NOT NULL,
    "buyer_nit" TEXT NOT NULL,
    "buyer_complement" TEXT,
    "buyer_name" TEXT NOT NULL,
    "total_bob" DOUBLE PRECISION NOT NULL,
    "discount_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "non_taxable_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "SalesInvoiceStatus" NOT NULL DEFAULT 'VALID',
    "voided_at" TIMESTAMP(3),
    "void_reason" TEXT,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_invoices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "accounting_periods" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "closed_at" TIMESTAMP(3),
    "closed_by_id" TEXT,
    "reopened_at" TIMESTAMP(3),
    "reopened_by_id" TEXT,
    "reopen_reason" TEXT,
    "summary" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounting_periods_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "sales_invoices_farm_id_issued_at_idx" ON "sales_invoices"("farm_id", "issued_at");

CREATE INDEX IF NOT EXISTS "sales_invoices_sale_execution_id_idx" ON "sales_invoices"("sale_execution_id");

CREATE UNIQUE INDEX IF NOT EXISTS "accounting_periods_farm_id_year_month_key" ON "accounting_periods"("farm_id", "year", "month");

ALTER TABLE "sales_invoices" DROP CONSTRAINT IF EXISTS "sales_invoices_farm_id_fkey";

ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sales_invoices" DROP CONSTRAINT IF EXISTS "sales_invoices_customer_id_fkey";

ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "sales_invoices" DROP CONSTRAINT IF EXISTS "sales_invoices_sale_execution_id_fkey";

ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "sales_invoices" DROP CONSTRAINT IF EXISTS "sales_invoices_animal_sale_id_fkey";

ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_animal_sale_id_fkey" FOREIGN KEY ("animal_sale_id") REFERENCES "animal_sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "accounting_periods" DROP CONSTRAINT IF EXISTS "accounting_periods_farm_id_fkey";

ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
