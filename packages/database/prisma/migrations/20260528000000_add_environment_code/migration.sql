-- AlterTable: add code (required) and make name optional
ALTER TABLE "environments" ADD COLUMN IF NOT EXISTS "code" TEXT;
UPDATE "environments" SET "code" = "id" WHERE "code" IS NULL;
ALTER TABLE "environments" ALTER COLUMN "code" SET NOT NULL;
ALTER TABLE "environments" ALTER COLUMN "name" DROP NOT NULL;

-- CreateIndex: unique code per farm
DROP INDEX IF EXISTS "environments_farm_id_code_key";
CREATE UNIQUE INDEX "environments_farm_id_code_key" ON "environments"("farm_id", "code");
