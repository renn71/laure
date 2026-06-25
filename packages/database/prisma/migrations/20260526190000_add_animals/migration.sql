-- CreateEnum
CREATE TYPE "AnimalType" AS ENUM ('MOTHER', 'PIGLET', 'BOAR');

-- CreateEnum
CREATE TYPE "AnimalStatus" AS ENUM ('ALIVE', 'DEAD', 'SOLD', 'DISCARDED');

-- CreateTable
CREATE TABLE "animals" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "pen_id" TEXT,
    "ear_tag" TEXT NOT NULL,
    "type" "AnimalType" NOT NULL,
    "status" "AnimalStatus" NOT NULL DEFAULT 'ALIVE',
    "breed" TEXT,
    "birth_date" TIMESTAMP(3),
    "weight" DOUBLE PRECISION,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "animals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "animal_location_history" (
    "id" TEXT NOT NULL,
    "animal_id" TEXT NOT NULL,
    "pen_id" TEXT NOT NULL,
    "entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exited_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_location_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "animals_farm_id_ear_tag_key" ON "animals"("farm_id", "ear_tag");

-- CreateIndex
CREATE INDEX "animals_farm_id_idx" ON "animals"("farm_id");

-- CreateIndex
CREATE INDEX "animals_pen_id_idx" ON "animals"("pen_id");

-- CreateIndex
CREATE INDEX "animals_farm_id_status_idx" ON "animals"("farm_id", "status");

-- CreateIndex
CREATE INDEX "animals_farm_id_type_idx" ON "animals"("farm_id", "type");

-- CreateIndex
CREATE INDEX "animal_location_history_animal_id_idx" ON "animal_location_history"("animal_id");

-- CreateIndex
CREATE INDEX "animal_location_history_pen_id_idx" ON "animal_location_history"("pen_id");

-- CreateIndex
CREATE INDEX "animal_location_history_animal_id_exited_at_idx" ON "animal_location_history"("animal_id", "exited_at");

-- AddForeignKey
ALTER TABLE "animals" ADD CONSTRAINT "animals_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animals" ADD CONSTRAINT "animals_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_location_history" ADD CONSTRAINT "animal_location_history_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_location_history" ADD CONSTRAINT "animal_location_history_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE CASCADE ON UPDATE CASCADE;
