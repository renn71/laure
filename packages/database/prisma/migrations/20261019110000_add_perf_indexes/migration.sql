-- Índices para listados por fecha, alertas por tipo y tareas por responsable (idempotente).
CREATE INDEX IF NOT EXISTS "inventory_movements_farm_id_recorded_at_idx" ON "inventory_movements"("farm_id", "recorded_at");
CREATE INDEX IF NOT EXISTS "weight_records_farm_id_recorded_at_idx" ON "weight_records"("farm_id", "recorded_at");
CREATE INDEX IF NOT EXISTS "alerts_farm_id_type_created_at_idx" ON "alerts"("farm_id", "type", "created_at");
CREATE INDEX IF NOT EXISTS "farm_tasks_assigned_to_id_status_idx" ON "farm_tasks"("assigned_to_id", "status");
CREATE INDEX IF NOT EXISTS "farm_tasks_farm_id_due_date_idx" ON "farm_tasks"("farm_id", "due_date");
