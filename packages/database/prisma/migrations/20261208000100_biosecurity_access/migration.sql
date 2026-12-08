-- Roles de sistema ya creados: reciben los permisos de bioseguridad (los roles nuevos salen de las plantillas).
UPDATE "roles" SET "permissions" = "permissions" || '["biosecurity.view","biosecurity.record"]'::jsonb
WHERE "is_system" AND "legacy_role" IN ('CARETAKER', 'SECURITY', 'VETERINARIAN') AND NOT "permissions" ? 'biosecurity.view';

UPDATE "roles" SET "permissions" = "permissions" || '["biosecurity.manage"]'::jsonb
WHERE "is_system" AND "legacy_role" = 'VETERINARIAN' AND NOT "permissions" ? 'biosecurity.manage';

-- Granjas con lista de módulos fijada: sin esto el módulo nuevo quedaría apagado.
UPDATE "farms" SET "enabled_modules" = "enabled_modules" || '["biosecurity"]'::jsonb
WHERE jsonb_typeof("enabled_modules") = 'array' AND NOT "enabled_modules" ? 'biosecurity';
