-- CreateEnum
CREATE TYPE "BiosecurityLogType" AS ENUM ('CLEANING_DISINFECTION', 'PEST_CONTROL', 'CARCASS_DISPOSAL', 'WASTE_MANAGEMENT', 'DISEASE_SUSPICION');

-- AlterEnum
ALTER TYPE "EnvironmentType" ADD VALUE 'GROWING';

-- AlterTable
ALTER TABLE "farms" ADD COLUMN     "address" TEXT,
ADD COLUMN     "department" TEXT,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "nit" TEXT,
ADD COLUMN     "owner_name" TEXT,
ADD COLUMN     "production_settings" JSONB,
ADD COLUMN     "senasag_code" TEXT,
ADD COLUMN     "senasag_expires_at" TIMESTAMP(3),
ADD COLUMN     "vet_accreditation" TEXT,
ADD COLUMN     "vet_name" TEXT;

-- AlterTable
ALTER TABLE "animals" ADD COLUMN     "entry_gma_number" TEXT,
ADD COLUMN     "origin_farm_name" TEXT,
ADD COLUMN     "withdrawal_until" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "animal_batches" ADD COLUMN     "entry_gma_number" TEXT,
ADD COLUMN     "origin_department" TEXT,
ADD COLUMN     "origin_farm_name" TEXT,
ADD COLUMN     "origin_senasag_code" TEXT;

-- CreateTable
CREATE TABLE "visitor_logs" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "visitor_name" TEXT NOT NULL,
    "document_id" TEXT,
    "company" TEXT,
    "vehicle_plate" TEXT,
    "purpose" TEXT NOT NULL,
    "last_pig_contact" TIMESTAMP(3),
    "disinfected" BOOLEAN NOT NULL DEFAULT false,
    "entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exited_at" TIMESTAMP(3),
    "notes" TEXT,
    "user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "biosecurity_logs" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "type" "BiosecurityLogType" NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "area" TEXT,
    "method" TEXT,
    "quantity" TEXT,
    "responsible" TEXT,
    "description" TEXT,
    "notified_at" TIMESTAMP(3),
    "user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "biosecurity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_lots" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "lot_number" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "visitor_logs_farm_id_entered_at_idx" ON "visitor_logs"("farm_id", "entered_at");

-- CreateIndex
CREATE INDEX "biosecurity_logs_farm_id_type_occurred_at_idx" ON "biosecurity_logs"("farm_id", "type", "occurred_at");

-- CreateIndex
CREATE INDEX "inventory_lots_farm_id_expires_at_idx" ON "inventory_lots"("farm_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens"("user_id");

-- AddForeignKey
ALTER TABLE "visitor_logs" ADD CONSTRAINT "visitor_logs_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "biosecurity_logs" ADD CONSTRAINT "biosecurity_logs_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

