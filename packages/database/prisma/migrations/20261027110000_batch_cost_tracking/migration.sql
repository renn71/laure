ALTER TABLE "animal_batches" ADD COLUMN IF NOT EXISTS "birth_date" TIMESTAMP(3);
ALTER TABLE "animal_batches" ADD COLUMN IF NOT EXISTS "inherited_cost" JSONB;
ALTER TABLE "animal_batches" ADD COLUMN IF NOT EXISTS "allocated_cost_bob" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "animal_batches" ADD COLUMN IF NOT EXISTS "withdrawal_until" TIMESTAMP(3);
ALTER TABLE "animal_batches" ADD COLUMN IF NOT EXISTS "close_reason" TEXT;
ALTER TABLE "animal_batches" ADD COLUMN IF NOT EXISTS "closed_at" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "animal_batches_mother_animal_id_idx" ON "animal_batches"("mother_animal_id");
CREATE INDEX IF NOT EXISTS "animal_batches_source_batch_id_idx" ON "animal_batches"("source_batch_id");
ALTER TABLE "batch_cost_snapshots" ADD COLUMN IF NOT EXISTS "expense_cost_bob" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "batch_cost_snapshots" ADD COLUMN IF NOT EXISTS "origin_cost_bob" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "batch_cost_snapshots" ADD COLUMN IF NOT EXISTS "total_cost_bob" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "batch_cycle_links" ADD COLUMN IF NOT EXISTS "piglet_count" INTEGER;
-- Lo ya vendido cuenta como costo asignado (evita volver a cargarlo en ventas futuras).
UPDATE "animal_batches" b SET "allocated_cost_bob" = s.total
FROM (SELECT batch_id, SUM(food_cost_bob + medicine_cost_bob) AS total FROM "batch_cost_snapshots" GROUP BY batch_id) s
WHERE s.batch_id = b.id AND b."allocated_cost_bob" = 0;
