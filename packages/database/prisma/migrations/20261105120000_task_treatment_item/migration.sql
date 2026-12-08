ALTER TABLE "farm_tasks" ADD COLUMN IF NOT EXISTS "inventory_item_id" TEXT;

ALTER TABLE "farm_tasks" DROP CONSTRAINT IF EXISTS "farm_tasks_inventory_item_id_fkey";

ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

