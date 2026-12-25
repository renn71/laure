-- Almacenes: insumos archivados, movimientos anulados, recepción incompleta y bolsas en camino. Se puede repetir.
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3);
ALTER TABLE "inventory_movements" ADD COLUMN IF NOT EXISTS "voided_at" TIMESTAMP(3);
ALTER TABLE "inventory_movements" ADD COLUMN IF NOT EXISTS "undo" JSONB;
ALTER TABLE "inventory_transfer_lines" ADD COLUMN IF NOT EXISTS "received_quantity" DOUBLE PRECISION;
ALTER TABLE "food_bags" ADD COLUMN IF NOT EXISTS "transfer_id" TEXT;
