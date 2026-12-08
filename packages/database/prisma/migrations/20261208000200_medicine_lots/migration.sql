-- AlterTable
ALTER TABLE "inventory_lots" ADD COLUMN "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "inventory_movements" ADD COLUMN "lot_number" TEXT;

-- AlterTable
ALTER TABLE "purchase_lines" ADD COLUMN "lot_number" TEXT,
ADD COLUMN "expires_at" TIMESTAMP(3);
