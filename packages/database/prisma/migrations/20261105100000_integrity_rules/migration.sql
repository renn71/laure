-- Una madre no puede tener dos ciclos activos a la vez (evita doble servicio/parto por carreras).
CREATE UNIQUE INDEX IF NOT EXISTS "reproductive_cycles_one_active_per_mother"
  ON "reproductive_cycles" ("mother_animal_id")
  WHERE "status" IN ('OPEN', 'GESTATING', 'LACTATING');

-- Días de retiro de medicamentos.
ALTER TABLE "inventory_items" ADD COLUMN IF NOT EXISTS "withdrawal_days" INTEGER;
