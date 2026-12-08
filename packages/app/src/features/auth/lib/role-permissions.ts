import type { FarmRole, SessionAccess } from '../types';

export type ActionKey =
  | 'create_mother'
  | 'create_batch'
  | 'record_weight'
  | 'record_food'
  | 'apply_treatment'
  | 'change_pen'
  | 'discard_animal'
  | 'view_finances'
  | 'view_sales'
  | 'create_sale'
  | 'view_tasks'
  | 'view_monitor'
  | 'manage_medicine_stock'
  | 'record_observation'
  | 'close_batch'
  | 'complete_task'
  | 'manage_tasks'
  | 'view_warehouse'
  | 'operate_warehouse'
  | 'record_visitor';

/** Qué permisos del servidor habilitan cada acción de la app (basta con uno). */
const ACTION_PERMISSIONS: Record<ActionKey, string[]> = {
  create_mother: ['animals.create'],
  create_batch: ['batches.create'],
  record_weight: ['animals.weigh', 'batches.weigh'],
  record_food: ['warehouse.feed'],
  apply_treatment: ['medicine.treat'],
  change_pen: ['animals.move', 'batches.transfer'],
  discard_animal: ['animals.discard'],
  view_finances: ['finance.view'],
  view_sales: ['sales.view'],
  create_sale: ['sales.create'],
  view_tasks: ['tasks.view'],
  view_monitor: ['infrastructure.view'],
  manage_medicine_stock: ['warehouse.manage'],
  record_observation: ['observations.create'],
  close_batch: ['batches.close'],
  complete_task: ['tasks.complete', 'tasks.manage'],
  manage_tasks: ['tasks.manage'],
  view_warehouse: ['warehouse.view', 'warehouse.feed', 'medicine.view', 'medicine.treat'],
  operate_warehouse: ['warehouse.manage'],
  record_visitor: ['biosecurity.record'],
};

/**
 * Permisos de la sesión actual. Los asigna AuthProvider al cambiar el usuario (los calcula el servidor a partir de
 * todos los roles del usuario en la granja activa). Si faltan (servidor viejo), se usa el rol antiguo.
 */
let currentAccess: SessionAccess | null = null;

export function setCurrentAccess(access: SessionAccess | null | undefined): void {
  currentAccess = access ?? null;
}

const LEGACY_ACTIONS: Record<FarmRole, ActionKey[]> = {
  FARM_ADMIN: Object.keys(ACTION_PERMISSIONS) as ActionKey[],
  CARETAKER: ['create_mother', 'create_batch', 'record_weight', 'record_food', 'change_pen', 'discard_animal', 'record_observation', 'view_tasks', 'complete_task', 'view_monitor', 'view_warehouse', 'record_visitor'],
  VETERINARIAN: ['apply_treatment', 'record_weight', 'record_observation', 'discard_animal', 'view_tasks', 'complete_task', 'view_monitor', 'view_warehouse', 'record_visitor'],
  SECURITY: ['record_observation', 'view_tasks', 'complete_task', 'record_visitor'],
  WAREHOUSE: ['manage_medicine_stock', 'view_tasks', 'complete_task', 'view_warehouse', 'operate_warehouse'],
};

export function canPerform(role: FarmRole | null | undefined, action: ActionKey): boolean {
  if (currentAccess) return ACTION_PERMISSIONS[action].some((p) => currentAccess!.permissions.includes(p));
  if (!role) return false;
  return LEGACY_ACTIONS[role].includes(action);
}

/** ¿El módulo está activo en la granja y el usuario puede entrar? Sin datos del servidor, se asume que sí. */
export function hasModule(key: string): boolean {
  return currentAccess ? currentAccess.modules.includes(key) : true;
}

/** Función de detalle encendida en la granja (se apaga desde la web: Configuración → Funciones). */
export function isFeatureOn(key: string): boolean {
  return currentAccess?.features?.[key] !== false;
}

export const ROLE_LABELS: Record<FarmRole, string> = {
  FARM_ADMIN: 'Administrador de granja',
  CARETAKER: 'Cuidador',
  VETERINARIAN: 'Veterinario',
  SECURITY: 'Seguridad',
  WAREHOUSE: 'Almacén',
};
