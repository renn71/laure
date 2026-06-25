-- CreateEnum
CREATE TYPE "BatchOrigin" AS ENUM ('WEANING', 'EXTERNAL', 'TRANSFER');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('ACTIVE', 'TRANSFERRED', 'SOLD', 'CLOSED');

-- CreateTable
CREATE TABLE "animal_batches" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "environment_id" TEXT NOT NULL,
    "pen_id" TEXT,
    "origin" "BatchOrigin" NOT NULL,
    "status" "BatchStatus" NOT NULL DEFAULT 'ACTIVE',
    "initial_quantity" INTEGER NOT NULL,
    "current_quantity" INTEGER NOT NULL,
    "avg_entry_weight_kg" DOUBLE PRECISION,
    "avg_current_weight_kg" DOUBLE PRECISION,
    "entry_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mother_animal_id" TEXT,
    "source_batch_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "animal_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_weight_records" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "user_id" TEXT,
    "avg_weight_kg" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL,
    "notes" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_weight_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "animal_batches_farm_id_code_key" ON "animal_batches"("farm_id", "code");
CREATE INDEX "animal_batches_farm_id_idx" ON "animal_batches"("farm_id");
CREATE INDEX "animal_batches_farm_id_status_idx" ON "animal_batches"("farm_id", "status");
CREATE INDEX "animal_batches_environment_id_idx" ON "animal_batches"("environment_id");
CREATE INDEX "animal_batches_pen_id_idx" ON "animal_batches"("pen_id");
CREATE INDEX "batch_weight_records_batch_id_idx" ON "batch_weight_records"("batch_id");
CREATE INDEX "batch_weight_records_farm_id_idx" ON "batch_weight_records"("farm_id");
CREATE INDEX "batch_weight_records_batch_id_recorded_at_idx" ON "batch_weight_records"("batch_id", "recorded_at");

-- AddForeignKey
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_mother_animal_id_fkey" FOREIGN KEY ("mother_animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_source_batch_id_fkey" FOREIGN KEY ("source_batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
