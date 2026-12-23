import type { AlertType } from "@greeet/database";

/** Quién ve cada tipo de aviso: basta con uno de esos permisos. Así un aviso no revela datos de un módulo sin acceso. */
export const ALERT_ACCESS: Record<AlertType, string[]> = {
  MORTALITY: ["observations.view", "animals.view", "batches.view", "medicine.view", "biosecurity.view"],
  DISEASE: ["observations.view", "animals.view", "batches.view", "medicine.view", "biosecurity.view"],
  PARTO_INMINENTE: ["animals.view"],
  DESTETE_URGENTE: ["animals.view"],
  MADRE_VACIA: ["animals.view"],
  HEAT_EXPECTED: ["animals.view"],
  LOTE_LISTO: ["batches.view", "sales.view"],
  LOTE_ESTANCIA: ["batches.view"],
  STOCK_LOW: ["warehouse.view", "warehouse.feed", "medicine.view"],
  LOT_EXPIRING: ["warehouse.view", "medicine.view"],
  HEALTH_DUE: ["medicine.view"],
  WITHDRAWAL_ACTIVE: ["medicine.view", "sales.view"],
  TASK_OVERDUE: ["tasks.view"],
};

export function visibleAlertTypes(can: (anyOf: string[]) => boolean): AlertType[] {
  return (Object.keys(ALERT_ACCESS) as AlertType[]).filter((t) => can(ALERT_ACCESS[t]));
}
