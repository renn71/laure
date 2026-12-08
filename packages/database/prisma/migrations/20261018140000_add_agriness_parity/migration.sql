-- Pérdidas reproductivas, grupos de servicio, nodrizas y límite de registros antiguos (idempotente).

-- CreateEnum
DO $$ BEGIN
CREATE TYPE "ReproLossType" AS ENUM ('RETURN_TO_HEAT', 'ABORTION', 'NOT_PREGNANT', 'MOTHER_DEATH', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- CreateEnum
-- AlterTable
ALTER TABLE "farms" ADD COLUMN IF NOT EXISTS "retroactive_limit_days" INTEGER NOT NULL DEFAULT 30;

-- AlterTable
ALTER TABLE "reproductive_cycles" ADD COLUMN IF NOT EXISTS "failure_date" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "failure_type" "ReproLossType",
ADD COLUMN IF NOT EXISTS "service_group_id" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "service_groups" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "foster_transfers" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "from_cycle_id" TEXT NOT NULL,
    "to_cycle_id" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "transferred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "foster_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "service_groups_farm_id_idx" ON "service_groups"("farm_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "service_groups_farm_id_code_key" ON "service_groups"("farm_id", "code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "foster_transfers_farm_id_idx" ON "foster_transfers"("farm_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "foster_transfers_from_cycle_id_idx" ON "foster_transfers"("from_cycle_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "foster_transfers_to_cycle_id_idx" ON "foster_transfers"("to_cycle_id");

-- AddForeignKey
DO $$ BEGIN
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_service_group_id_fkey" FOREIGN KEY ("service_group_id") REFERENCES "service_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- AddForeignKey
DO $$ BEGIN
ALTER TABLE "service_groups" ADD CONSTRAINT "service_groups_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- AddForeignKey
DO $$ BEGIN
ALTER TABLE "foster_transfers" ADD CONSTRAINT "foster_transfers_from_cycle_id_fkey" FOREIGN KEY ("from_cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- AddForeignKey
DO $$ BEGIN
ALTER TABLE "foster_transfers" ADD CONSTRAINT "foster_transfers_to_cycle_id_fkey" FOREIGN KEY ("to_cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
