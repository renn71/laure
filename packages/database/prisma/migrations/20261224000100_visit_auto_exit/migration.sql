-- Visitas cerradas por el sistema al terminar el día (la hora de salida es aproximada). Se puede repetir.
ALTER TABLE "visitor_logs" ADD COLUMN IF NOT EXISTS "auto_exit" BOOLEAN NOT NULL DEFAULT false;
