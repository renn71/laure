-- Plano general de la granja y distribución interna de galpones (idempotente)
ALTER TABLE "farms" ADD COLUMN IF NOT EXISTS "site_plan" JSONB;
ALTER TABLE "barns" ADD COLUMN IF NOT EXISTS "layout" JSONB;
