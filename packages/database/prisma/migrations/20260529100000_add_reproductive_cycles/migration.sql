-- CreateEnum
CREATE TYPE "CycleStatus" AS ENUM ('OPEN', 'GESTATING', 'LACTATING', 'WEANED', 'FAILED');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('NATURAL', 'AI');

-- AlterTable
ALTER TABLE "animal_batches" ADD COLUMN     "cycle_id" TEXT;

-- AlterTable
ALTER TABLE "food_consumptions" ADD COLUMN     "cycle_id" TEXT;

-- AlterTable
ALTER TABLE "inventory_movements" ADD COLUMN     "cycle_id" TEXT;

-- AlterTable
ALTER TABLE "observations" ADD COLUMN     "cycle_id" TEXT;

-- AlterTable
ALTER TABLE "weight_records" ADD COLUMN     "cycle_id" TEXT;

-- CreateTable
CREATE TABLE "reproductive_cycles" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "mother_animal_id" TEXT NOT NULL,
    "cycle_number" INTEGER NOT NULL,
    "status" "CycleStatus" NOT NULL DEFAULT 'OPEN',
    "service_date" TIMESTAMP(3),
    "service_type" "ServiceType",
    "boar_animal_id" TEXT,
    "expected_farrow_date" TIMESTAMP(3),
    "actual_farrow_date" TIMESTAMP(3),
    "born_alive" INTEGER,
    "born_dead" INTEGER,
    "weaning_date" TIMESTAMP(3),
    "weaned_count" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reproductive_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reproductive_cycles_farm_id_idx" ON "reproductive_cycles"("farm_id");

-- CreateIndex
CREATE INDEX "reproductive_cycles_mother_animal_id_idx" ON "reproductive_cycles"("mother_animal_id");

-- CreateIndex
CREATE INDEX "reproductive_cycles_farm_id_status_idx" ON "reproductive_cycles"("farm_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "reproductive_cycles_mother_animal_id_cycle_number_key" ON "reproductive_cycles"("mother_animal_id", "cycle_number");

-- CreateIndex
CREATE INDEX "animal_batches_cycle_id_idx" ON "animal_batches"("cycle_id");

-- CreateIndex
CREATE INDEX "food_consumptions_cycle_id_idx" ON "food_consumptions"("cycle_id");

-- CreateIndex
CREATE INDEX "inventory_movements_cycle_id_idx" ON "inventory_movements"("cycle_id");

-- CreateIndex
CREATE INDEX "observations_cycle_id_idx" ON "observations"("cycle_id");

-- CreateIndex
CREATE INDEX "weight_records_cycle_id_idx" ON "weight_records"("cycle_id");

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_mother_animal_id_fkey" FOREIGN KEY ("mother_animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_boar_animal_id_fkey" FOREIGN KEY ("boar_animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
