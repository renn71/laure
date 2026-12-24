import { apiFetch, readJson as json } from "@/lib/api";

export type TaskStatus = "PENDING" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";
export type TaskType =
  | "FEEDING" | "VACCINATION" | "WEIGHING" | "CLEANING" | "MOVE"
  | "INSEMINATION" | "WEANING" | "MAINTENANCE" | "OTHER";

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En curso",
  DONE: "Completada",
  CANCELLED: "Cancelada",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: "Baja",
  NORMAL: "Normal",
  HIGH: "Alta",
  URGENT: "Urgente",
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  FEEDING: "Alimentación",
  VACCINATION: "Vacunación",
  WEIGHING: "Pesaje",
  CLEANING: "Limpieza",
  MOVE: "Movimiento",
  INSEMINATION: "Inseminación",
  WEANING: "Destete",
  MAINTENANCE: "Mantenimiento",
  OTHER: "Otra",
};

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

/** `withoutStock`: queda en el historial sin descontar (producto que no está cargado en el almacén). */
export type TaskTreatment = { itemId?: string; quantity: number; withoutStock?: boolean };

export type TaskSummary = { pending: number; overdue: number; today: number; mine: number };


export async function listTasks(farmId: string, params: Record<string, string | undefined> = {}): Promise<FarmTask[]> {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  const q = s.toString();
  return json(await apiFetch(`/farms/${farmId}/tasks${q ? `?${q}` : ""}`));
}

export async function fetchTaskSummary(farmId: string): Promise<TaskSummary> {
  return json(await apiFetch(`/farms/${farmId}/tasks/summary`));
}

export async function createTask(farmId: string, body: Record<string, unknown>): Promise<FarmTask> {
  return json(await apiFetch(`/farms/${farmId}/tasks`, { method: "POST", json: body }));
}

export async function updateTask(farmId: string, id: string, body: Record<string, unknown>): Promise<FarmTask> {
  return json(await apiFetch(`/farms/${farmId}/tasks/${id}`, { method: "PATCH", json: body }));
}

export async function completeTask(farmId: string, id: string, completionNotes?: string, treatment?: TaskTreatment): Promise<FarmTask> {
  return json(await apiFetch(`/farms/${farmId}/tasks/${id}/complete`, { method: "POST", json: { completionNotes, treatment } }));
}

/** La tarea puede registrar el tratamiento al completarse (vacunación con producto y destino). */
export function taskNeedsTreatment(t: FarmTask) {
  return t.type === "VACCINATION" && !!t.inventoryItem && (!!t.batch || !!t.animal);
}

export async function deleteTask(farmId: string, id: string): Promise<void> {
  await json(await apiFetch(`/farms/${farmId}/tasks/${id}`, { method: "DELETE" }));
}
