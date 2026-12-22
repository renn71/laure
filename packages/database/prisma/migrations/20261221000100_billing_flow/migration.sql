ALTER TABLE "subscription_invoices" ADD COLUMN IF NOT EXISTS "reported_at" TIMESTAMP(3);
ALTER TABLE "subscription_invoices" ADD COLUMN IF NOT EXISTS "reported_method" "PaymentMethod";
ALTER TABLE "subscription_invoices" ADD COLUMN IF NOT EXISTS "reported_reference" TEXT;
ALTER TABLE "subscription_invoices" ADD COLUMN IF NOT EXISTS "reported_note" TEXT;

CREATE TABLE IF NOT EXISTS "platform_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key")
);
