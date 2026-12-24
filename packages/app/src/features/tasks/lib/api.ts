import { apiDelete, apiGet, apiPatch, apiPost, qs } from '@/common/lib/api-client';

export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
export type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type TaskType =
  | 'FEEDING'
  | 'VACCINATION'
  | 'WEIGHING'
  | 'CLEANING'
  | 'MOVE'
  | 'INSEMINATION'
  | 'WEANING'
  | 'MAINTENANCE'
  | 'OTHER';

export type FarmTask = {
  id: string;
  title: string;
  description: string | null;
  type: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string | null;
  completedAt: string | null;
  completionNotes: string | null;
  recurrenceDays: number | null;
  assignedTo: { id: string; firstName: string; lastName: string } | null;
  pen: { id: string; code: string } | null;
  batch: { id: string; code: string } | null;
  animal: { id: string; earTag: string } | null;
  /** Producto del protocolo sanitario (vacuna/medicamento) a aplicar. */
  inventoryItem?: { id: string; name: string; unit: string } | null;
  dose?: number | null;
};

export type TaskTreatment = { itemId?: string; quantity: number; withoutStock?: boolean };

export type TaskSummary = { pending: number; overdue: number; today: number; mine: number };

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  FEEDING: 'Alimentación',
  VACCINATION: 'Vacunación',
  WEIGHING: 'Pesaje',
  CLEANING: 'Limpieza',
  MOVE: 'Movimiento',
  INSEMINATION: 'Inseminación',
  WEANING: 'Destete',
  MAINTENANCE: 'Mantenimiento',
  OTHER: 'Otra',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Baja',
  NORMAL: 'Normal',
  HIGH: 'Alta',
  URGENT: 'Urgente',
};

export async function listTasks(
  token: string,
  farmId: string,
  params: { status?: TaskStatus; scope?: 'all' | 'me' } = {},
): Promise<FarmTask[]> {
  return apiGet(token, `/farms/${farmId}/tasks${qs(params)}`);
}

export async function fetchTaskSummary(token: string, farmId: string): Promise<TaskSummary> {
  return apiGet(token, `/farms/${farmId}/tasks/summary`);
}

export async function completeTask(
  token: string,
  farmId: string,
  id: string,
  completionNotes?: string,
  treatment?: TaskTreatment,
): Promise<FarmTask> {
  return apiPost(token, `/farms/${farmId}/tasks/${id}/complete`, { completionNotes, treatment });
}

/** Vacunación con producto y destino: al completarla se registra el tratamiento. */
export function taskNeedsTreatment(t: FarmTask) {
  return t.type === 'VACCINATION' && !!t.inventoryItem && (!!t.batch || !!t.animal);
}

export async function startTask(token: string, farmId: string, id: string): Promise<FarmTask> {
  return apiPatch(token, `/farms/${farmId}/tasks/${id}`, { status: 'IN_PROGRESS' });
}

/** Registra el dispositivo para recibir notificaciones push de la granja. */
export async function registerDevice(
  token: string,
  farmId: string,
  body: { token: string; platform: 'IOS' | 'ANDROID' | 'WEB'; deviceName?: string },
): Promise<void> {
  await apiPost(token, `/farms/${farmId}/devices`, body, { noQueue: true });
}

export async function unregisterDevice(token: string, farmId: string, pushToken: string): Promise<void> {
  await apiDelete(token, `/farms/${farmId}/devices/${encodeURIComponent(pushToken)}`, { noQueue: true });
}

export type NewTaskInput = {
  title: string;
  type: TaskType;
  priority: TaskPriority;
  description?: string;
  dueDate?: string;
  assignedToId?: string;
  penId?: string;
  batchId?: string;
  animalId?: string;
};

/** Tarea rápida desde el campo (p. ej. "revisar bebedero de la jaula A-12"). */
export async function createTask(token: string, farmId: string, input: NewTaskInput): Promise<FarmTask> {
  return apiPost(token, `/farms/${farmId}/tasks`, input);
}
