-- Genética (línea y padres) y calendario sanitario (idempotente).
ALTER TABLE "animals" ADD COLUMN IF NOT EXISTS "line" TEXT;
ALTER TABLE "animals" ADD COLUMN IF NOT EXISTS "sire_id" TEXT;
ALTER TABLE "animals" ADD COLUMN IF NOT EXISTS "dam_id" TEXT;

DO $$ BEGIN
  ALTER TABLE "animals" ADD CONSTRAINT "animals_sire_id_fkey" FOREIGN KEY ("sire_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE "animals" ADD CONSTRAINT "animals_dam_id_fkey" FOREIGN KEY ("dam_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "HealthTargetType" AS ENUM ('MOTHER', 'BOAR', 'BATCH');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "HealthAnchor" AS ENUM ('DAYS_AFTER_SERVICE', 'DAYS_BEFORE_FARROW', 'DAYS_AFTER_FARROW', 'DAYS_AFTER_WEANING', 'BATCH_AGE_DAYS', 'EVERY_N_DAYS');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS "health_protocols" (
  "id" TEXT NOT NULL,
  "farm_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "target_type" "HealthTargetType" NOT NULL,
  "anchor" "HealthAnchor" NOT NULL,
  "offset_days" INTEGER NOT NULL,
  "inventory_item_id" TEXT,
  "notes" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "health_protocols_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "health_protocols_farm_id_idx" ON "health_protocols"("farm_id");

DO $$ BEGIN
  ALTER TABLE "health_protocols" ADD CONSTRAINT "health_protocols_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
