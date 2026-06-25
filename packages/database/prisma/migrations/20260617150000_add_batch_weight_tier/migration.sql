-- CreateEnum
CREATE TYPE "BatchWeightTier" AS ENUM ('HEAVY', 'MEDIUM', 'LIGHT');

-- AlterTable
ALTER TABLE "animal_batches" ADD COLUMN "weight_tier" "BatchWeightTier";
