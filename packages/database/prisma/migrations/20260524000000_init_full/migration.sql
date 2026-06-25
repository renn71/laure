-- CreateEnum
CREATE TYPE "FarmRole" AS ENUM ('FARM_ADMIN', 'CARETAKER', 'VETERINARIAN', 'SECURITY', 'WAREHOUSE');

-- CreateEnum
CREATE TYPE "EnvironmentType" AS ENUM ('REPRODUCTION', 'QUARANTINE', 'MATERNITY', 'NURSERY', 'REARING', 'FINISHING', 'OTHER');

-- CreateTable
CREATE TABLE "farms" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT '',
    "country" TEXT NOT NULL DEFAULT 'BO',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "platform_level" TEXT,
    "active_farm_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_memberships" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "role" "FarmRole" NOT NULL,
    "extra_permissions" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farm_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "environments" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "EnvironmentType" NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "environments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "barns" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "environment_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rows" INTEGER NOT NULL,
    "cols" INTEGER NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "barns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pens" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "barn_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "row" INTEGER NOT NULL,
    "col" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'empty',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "farm_memberships_farm_id_idx" ON "farm_memberships"("farm_id");

-- CreateIndex
CREATE INDEX "farm_memberships_user_id_idx" ON "farm_memberships"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "farm_memberships_user_id_farm_id_key" ON "farm_memberships"("user_id", "farm_id");

-- CreateIndex
CREATE INDEX "environments_farm_id_idx" ON "environments"("farm_id");

-- CreateIndex
CREATE INDEX "barns_farm_id_idx" ON "barns"("farm_id");

-- CreateIndex
CREATE INDEX "barns_environment_id_idx" ON "barns"("environment_id");

-- CreateIndex
CREATE UNIQUE INDEX "pens_code_key" ON "pens"("code");

-- CreateIndex
CREATE INDEX "pens_farm_id_idx" ON "pens"("farm_id");

-- CreateIndex
CREATE INDEX "pens_barn_id_idx" ON "pens"("barn_id");

-- CreateIndex
CREATE UNIQUE INDEX "pens_barn_id_row_col_key" ON "pens"("barn_id", "row", "col");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_active_farm_id_fkey" FOREIGN KEY ("active_farm_id") REFERENCES "farms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_memberships" ADD CONSTRAINT "farm_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_memberships" ADD CONSTRAINT "farm_memberships_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "environments" ADD CONSTRAINT "environments_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barns" ADD CONSTRAINT "barns_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barns" ADD CONSTRAINT "barns_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pens" ADD CONSTRAINT "pens_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pens" ADD CONSTRAINT "pens_barn_id_fkey" FOREIGN KEY ("barn_id") REFERENCES "barns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
