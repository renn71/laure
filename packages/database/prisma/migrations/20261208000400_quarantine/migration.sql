-- AlterTable
ALTER TABLE "animal_batches" ADD COLUMN     "quarantine_until" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "animals" ADD COLUMN     "quarantine_until" TIMESTAMP(3);

