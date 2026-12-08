-- AlterTable
ALTER TABLE "farm_tasks" ADD COLUMN     "dose" DOUBLE PRECISION,
ADD COLUMN     "treatment_plan_id" TEXT;

-- AlterTable
ALTER TABLE "inventory_lots" ADD COLUMN     "warehouse_id" TEXT;

-- AlterTable
ALTER TABLE "inventory_movements" ADD COLUMN     "lot_detail" JSONB;

-- CreateTable
CREATE TABLE "treatment_plans" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "animal_id" TEXT,
    "batch_id" TEXT,
    "diagnosis" TEXT,
    "dose" DOUBLE PRECISION NOT NULL,
    "applications" INTEGER NOT NULL,
    "interval_days" INTEGER NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "prescribed_by" TEXT,
    "notes" TEXT,
    "created_by_id" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "treatment_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "treatment_plans_farm_id_created_at_idx" ON "treatment_plans"("farm_id", "created_at");

-- CreateIndex
CREATE INDEX "inventory_lots_item_id_warehouse_id_idx" ON "inventory_lots"("item_id", "warehouse_id");

-- AddForeignKey
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_treatment_plan_id_fkey" FOREIGN KEY ("treatment_plan_id") REFERENCES "treatment_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Los lotes que ya existían quedan en el almacén principal de su granja.
UPDATE "inventory_lots" l SET "warehouse_id" = w."id" FROM "warehouses" w WHERE w."farm_id" = l."farm_id" AND w."is_default" AND l."warehouse_id" IS NULL;
