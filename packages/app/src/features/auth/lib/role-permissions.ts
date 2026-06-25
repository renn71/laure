import type { FarmRole } from '../types';

export type ActionKey =
  | 'create_mother'
  | 'create_batch'
  | 'record_weight'
  | 'record_food'
  | 'apply_treatment'
  | 'change_pen'
  | 'discard_animal'
  | 'view_finances'
  | 'manage_medicine_stock'
  | 'record_observation';

const ALL_ACTIONS: ActionKey[] = [
  'create_mother',
  'create_batch',
  'record_weight',
  'record_food',
  'apply_treatment',
  'change_pen',
  'discard_animal',
  'view_finances',
  'manage_medicine_stock',
  'record_observation',
];

const ROLE_ACTIONS: Record<FarmRole, ActionKey[]> = {
  FARM_ADMIN: ALL_ACTIONS,
  CARETAKER: [
    'create_mother',
    'create_batch',
    'record_weight',
    'record_food',
    'change_pen',
    'record_observation',
  ],
  VETERINARIAN: ['apply_treatment', 'record_weight', 'record_observation', 'discard_animal'],
  SECURITY: ['record_observation'],
  WAREHOUSE: ['manage_medicine_stock'],
};

export function canPerform(role: FarmRole | null | undefined, action: ActionKey): boolean {
  if (!role) return false;
  return ROLE_ACTIONS[role].includes(action);
}

export const ROLE_LABELS: Record<FarmRole, string> = {
  FARM_ADMIN: 'Administrador de granja',
  CARETAKER: 'Cuidador',
  VETERINARIAN: 'Veterinario',
  SECURITY: 'Seguridad',
  WAREHOUSE: 'Almacén',
};
