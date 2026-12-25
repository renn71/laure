import type { FarmRole, SessionAccess } from '../types';

/** Qué permisos del servidor (módulo.vista.acción) habilitan cada acción de la app; basta con uno. */
const ACTION_PERMISSIONS = {
  create_mother: ['animals.mothers.create'],
  create_batch: ['batches.lots.create'],
  record_cycles: ['animals.mothers.cycles'],
  weigh_animal: ['animals.mothers.weigh'],
  weigh_batch: ['batches.lots.weigh'],
  record_food: ['warehouse.food.feed'],
  apply_treatment: ['medicine.treatments.create'],
  move_animal: ['animals.mothers.move'],
  move_batch: ['batches.lots.transfer'],
  discard_animal: ['animals.mothers.discard'],
  discard_batch: ['batches.lots.edit'],
  view_sales: ['sales.quick.view', 'sales.orders.view', 'sales.receivables.view'],
  view_orders: ['sales.orders.view'],
  view_receivables: ['sales.receivables.view'],
  create_sale: ['sales.quick.create'],
  view_tasks: ['tasks.list.view'],
  complete_task: ['tasks.list.complete'],
  manage_tasks: ['tasks.list.create'],
  edit_tasks: ['tasks.list.edit'],
  view_monitor: ['infrastructure.monitor.view'],
  record_observation: ['observations.notes.create'],
  close_batch: ['batches.lots.close'],
  view_warehouse: ['warehouse.stock.view', 'warehouse.food.view', 'warehouse.food.feed', 'medicine.items.view', 'medicine.treatments.create'],
  view_food: ['warehouse.food.view', 'warehouse.food.feed'],
  operate_warehouse: ['warehouse.movements.create'],
  view_transfers: ['warehouse.transfers.view'],
  receive_transfers: ['warehouse.transfers.edit'],
  create_transfers: ['warehouse.transfers.create'],
  view_counts: ['warehouse.counts.view'],
  open_counts: ['warehouse.counts.create'],
  count_stock: ['warehouse.counts.edit'],
  view_purchases: ['warehouse.orders.view'],
  receive_purchases: ['warehouse.orders.edit'],
  record_visitor: ['biosecurity.visits.create'],
  record_activity: ['biosecurity.logs.create'],
} satisfies Record<string, string[]>;

export type ActionKey = keyof typeof ACTION_PERMISSIONS;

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
  CARETAKER: ['create_mother', 'record_cycles', 'create_batch', 'weigh_animal', 'weigh_batch', 'record_food', 'view_food', 'move_animal', 'move_batch', 'discard_animal', 'discard_batch', 'record_observation', 'view_tasks', 'complete_task', 'view_monitor', 'view_warehouse', 'record_visitor', 'record_activity'],
  VETERINARIAN: ['apply_treatment', 'record_cycles', 'weigh_animal', 'weigh_batch', 'record_observation', 'discard_animal', 'view_tasks', 'complete_task', 'view_monitor', 'view_warehouse', 'record_visitor', 'record_activity'],
  SECURITY: ['record_observation', 'view_tasks', 'complete_task', 'record_visitor', 'record_activity'],
  WAREHOUSE: ['view_food', 'view_tasks', 'complete_task', 'view_warehouse', 'operate_warehouse', 'view_transfers', 'receive_transfers', 'create_transfers', 'view_counts', 'open_counts', 'count_stock', 'view_purchases', 'receive_purchases'],
};

export function canPerform(role: FarmRole | null | undefined, action: ActionKey): boolean {
  if (currentAccess) return ACTION_PERMISSIONS[action].some((p: string) => currentAccess!.permissions.includes(p));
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
