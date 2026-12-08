DO $$ BEGIN CREATE TYPE "AnimalOrigin" AS ENUM ('BORN', 'PURCHASED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE TYPE "PregnancyCheckMethod" AS ENUM ('ULTRASOUND', 'NO_RETURN', 'VISUAL'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "food_bags" DROP CONSTRAINT IF EXISTS "food_bags_item_id_fkey";

ALTER TABLE "inventory_count_lines" DROP CONSTRAINT IF EXISTS "inventory_count_lines_item_id_fkey";

ALTER TABLE "inventory_movements" DROP CONSTRAINT IF EXISTS "inventory_movements_item_id_fkey";

ALTER TABLE "inventory_transfer_lines" DROP CONSTRAINT IF EXISTS "inventory_transfer_lines_item_id_fkey";

ALTER TABLE "reproductive_cycles" DROP CONSTRAINT IF EXISTS "reproductive_cycles_mother_animal_id_fkey";

ALTER TABLE "weight_records" DROP CONSTRAINT IF EXISTS "weight_records_animal_id_fkey";

ALTER TABLE "animals" ADD COLUMN IF NOT EXISTS "entry_date" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "exit_date" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "exit_reason" TEXT,
ADD COLUMN IF NOT EXISTS "origin" "AnimalOrigin" NOT NULL DEFAULT 'BORN',
ADD COLUMN IF NOT EXISTS "purchase_cost_bob" DOUBLE PRECISION;

ALTER TABLE "reproductive_cycles" ADD COLUMN IF NOT EXISTS "pregnancy_check_date" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "pregnancy_check_method" "PregnancyCheckMethod",
ADD COLUMN IF NOT EXISTS "pregnancy_confirmed" BOOLEAN;

CREATE TABLE IF NOT EXISTS "cycle_services" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "cycle_id" TEXT NOT NULL,
    "service_date" TIMESTAMP(3) NOT NULL,
    "service_type" "ServiceType" NOT NULL,
    "boar_animal_id" TEXT,
    "dose_code" TEXT,
    "technician" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cycle_services_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "animal_sales" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "animal_id" TEXT NOT NULL,
    "customer_id" TEXT,
    "sold_at" TIMESTAMP(3) NOT NULL,
    "weight_kg" DOUBLE PRECISION,
    "amount_bob" DOUBLE PRECISION NOT NULL,
    "payment_method" "PaymentMethod",
    "cash_account_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_sales_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "cycle_services_cycle_id_idx" ON "cycle_services"("cycle_id");

CREATE INDEX IF NOT EXISTS "cycle_services_farm_id_service_date_idx" ON "cycle_services"("farm_id", "service_date");

CREATE UNIQUE INDEX IF NOT EXISTS "animal_sales_animal_id_key" ON "animal_sales"("animal_id");

CREATE INDEX IF NOT EXISTS "animal_sales_farm_id_sold_at_idx" ON "animal_sales"("farm_id", "sold_at");

ALTER TABLE "weight_records" DROP CONSTRAINT IF EXISTS "weight_records_animal_id_fkey";

ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inventory_movements" DROP CONSTRAINT IF EXISTS "inventory_movements_item_id_fkey";

ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inventory_transfer_lines" DROP CONSTRAINT IF EXISTS "inventory_transfer_lines_item_id_fkey";

ALTER TABLE "inventory_transfer_lines" ADD CONSTRAINT "inventory_transfer_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inventory_count_lines" DROP CONSTRAINT IF EXISTS "inventory_count_lines_item_id_fkey";

ALTER TABLE "inventory_count_lines" ADD CONSTRAINT "inventory_count_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "food_bags" DROP CONSTRAINT IF EXISTS "food_bags_item_id_fkey";

ALTER TABLE "food_bags" ADD CONSTRAINT "food_bags_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "reproductive_cycles" DROP CONSTRAINT IF EXISTS "reproductive_cycles_mother_animal_id_fkey";

ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_mother_animal_id_fkey" FOREIGN KEY ("mother_animal_id") REFERENCES "animals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "cycle_services" DROP CONSTRAINT IF EXISTS "cycle_services_farm_id_fkey";

ALTER TABLE "cycle_services" ADD CONSTRAINT "cycle_services_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "cycle_services" DROP CONSTRAINT IF EXISTS "cycle_services_cycle_id_fkey";

ALTER TABLE "cycle_services" ADD CONSTRAINT "cycle_services_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "cycle_services" DROP CONSTRAINT IF EXISTS "cycle_services_boar_animal_id_fkey";

ALTER TABLE "cycle_services" ADD CONSTRAINT "cycle_services_boar_animal_id_fkey" FOREIGN KEY ("boar_animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "animal_sales" DROP CONSTRAINT IF EXISTS "animal_sales_farm_id_fkey";

ALTER TABLE "animal_sales" ADD CONSTRAINT "animal_sales_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "animal_sales" DROP CONSTRAINT IF EXISTS "animal_sales_animal_id_fkey";

ALTER TABLE "animal_sales" ADD CONSTRAINT "animal_sales_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "animal_sales" DROP CONSTRAINT IF EXISTS "animal_sales_customer_id_fkey";

ALTER TABLE "animal_sales" ADD CONSTRAINT "animal_sales_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Servicios ya registrados en el ciclo pasan a la tabla de servicios.
INSERT INTO "cycle_services" ("id", "farm_id", "cycle_id", "service_date", "service_type", "boar_animal_id")
SELECT 'cs_' || c.id, c.farm_id, c.id, c.service_date, COALESCE(c.service_type, 'NATURAL'), c.boar_animal_id
FROM "reproductive_cycles" c
WHERE c.service_date IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "cycle_services" s WHERE s.cycle_id = c.id);
