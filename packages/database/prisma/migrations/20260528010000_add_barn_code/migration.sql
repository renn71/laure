-- AlterTable: add code (required) and make name optional
ALTER TABLE "barns" ADD COLUMN IF NOT EXISTS "code" TEXT;
UPDATE "barns" SET "code" = "id" WHERE "code" IS NULL;
ALTER TABLE "barns" ALTER COLUMN "code" SET NOT NULL;
ALTER TABLE "barns" ALTER COLUMN "name" DROP NOT NULL;

-- CreateIndex: unique code per farm
CREATE UNIQUE INDEX "barns_farm_id_code_key" ON "barns"("farm_id", "code");

