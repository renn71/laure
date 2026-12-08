-- Almacenes múltiples por granja: stock por almacén, movimientos con origen/destino y transferencias.
-- Idempotente (el historial de migraciones va por detrás del schema; ver README de database).

-- AlterEnum
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'TRANSFER';

-- AlterTable
ALTER TABLE "food_bags" ADD COLUMN IF NOT EXISTS "warehouse_id" TEXT;
ALTER TABLE "inventory_movements" ADD COLUMN IF NOT EXISTS "balance_after" DOUBLE PRECISION;
ALTER TABLE "inventory_movements" ADD COLUMN IF NOT EXISTS "target_warehouse_id" TEXT;
ALTER TABLE "inventory_movements" ADD COLUMN IF NOT EXISTS "warehouse_id" TEXT;
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "warehouse_id" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "warehouses" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "location" TEXT,
    "responsible_id" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "warehouse_stocks" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "min_stock" DOUBLE PRECISION,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warehouse_stocks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "warehouses_farm_id_idx" ON "warehouses"("farm_id");
CREATE UNIQUE INDEX IF NOT EXISTS "warehouses_farm_id_name_key" ON "warehouses"("farm_id", "name");
CREATE INDEX IF NOT EXISTS "warehouse_stocks_farm_id_idx" ON "warehouse_stocks"("farm_id");
CREATE INDEX IF NOT EXISTS "warehouse_stocks_item_id_idx" ON "warehouse_stocks"("item_id");
CREATE UNIQUE INDEX IF NOT EXISTS "warehouse_stocks_warehouse_id_item_id_key" ON "warehouse_stocks"("warehouse_id", "item_id");
CREATE INDEX IF NOT EXISTS "inventory_movements_warehouse_id_idx" ON "inventory_movements"("warehouse_id");
CREATE INDEX IF NOT EXISTS "inventory_movements_target_warehouse_id_idx" ON "inventory_movements"("target_warehouse_id");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_target_warehouse_id_fkey" FOREIGN KEY ("target_warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_responsible_id_fkey" FOREIGN KEY ("responsible_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "warehouse_stocks" ADD CONSTRAINT "warehouse_stocks_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "warehouse_stocks" ADD CONSTRAINT "warehouse_stocks_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "warehouse_stocks" ADD CONSTRAINT "warehouse_stocks_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "food_bags" ADD CONSTRAINT "food_bags_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "purchases" ADD CONSTRAINT "purchases_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── Datos existentes ─────────────────────────────────────────────────────────
-- 1. Un "Almacén principal" por defecto para cada granja que aún no tenga almacenes.
INSERT INTO "warehouses" ("id", "farm_id", "name", "is_default", "is_active", "created_at", "updated_at")
SELECT gen_random_uuid()::text, f."id", 'Almacén principal', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "farms" f
WHERE NOT EXISTS (SELECT 1 FROM "warehouses" w WHERE w."farm_id" = f."id");

-- 2. El stock actual de cada insumo pasa al almacén por defecto de su granja.
INSERT INTO "warehouse_stocks" ("id", "farm_id", "warehouse_id", "item_id", "quantity", "updated_at")
SELECT gen_random_uuid()::text, i."farm_id", w."id", i."id", i."stock", CURRENT_TIMESTAMP
FROM "inventory_items" i
JOIN "warehouses" w ON w."farm_id" = i."farm_id" AND w."is_default" = true
WHERE NOT EXISTS (SELECT 1 FROM "warehouse_stocks" s WHERE s."item_id" = i."id");

-- 3. Movimientos, bolsas de alimento y compras históricas quedan asignados al almacén por defecto.
UPDATE "inventory_movements" m SET "warehouse_id" = w."id"
FROM "warehouses" w
WHERE m."warehouse_id" IS NULL AND w."farm_id" = m."farm_id" AND w."is_default" = true;

UPDATE "food_bags" b SET "warehouse_id" = w."id"
FROM "warehouses" w
WHERE b."warehouse_id" IS NULL AND w."farm_id" = b."farm_id" AND w."is_default" = true;

UPDATE "purchases" p SET "warehouse_id" = w."id"
FROM "warehouses" w
WHERE p."warehouse_id" IS NULL AND p."applies_to_stock" = true AND w."farm_id" = p."farm_id" AND w."is_default" = true;
