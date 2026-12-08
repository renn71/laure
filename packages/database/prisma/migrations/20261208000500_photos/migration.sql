-- CreateTable
CREATE TABLE "photos" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "observation_id" TEXT,
    "movement_id" TEXT,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "photos_farm_id_idx" ON "photos"("farm_id");

-- CreateIndex
CREATE INDEX "photos_observation_id_idx" ON "photos"("observation_id");

-- CreateIndex
CREATE INDEX "photos_movement_id_idx" ON "photos"("movement_id");

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_observation_id_fkey" FOREIGN KEY ("observation_id") REFERENCES "observations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_movement_id_fkey" FOREIGN KEY ("movement_id") REFERENCES "inventory_movements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

