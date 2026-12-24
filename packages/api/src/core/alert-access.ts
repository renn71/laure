import type { AlertType } from "@greeet/database";

/** Quién ve cada tipo de aviso: basta con uno de esos permisos. Así un aviso no revela datos de un módulo sin acceso. */
export const ALERT_ACCESS: Record<AlertType, string[]> = {
  MORTALITY: ["observations.notes.view", "animals.mothers.view", "batches.lots.view", "medicine.treatments.view", "biosecurity.logs.view"],
  DISEASE: ["observations.notes.view", "animals.mothers.view", "batches.lots.view", "medicine.treatments.view", "biosecurity.logs.view"],
  PARTO_INMINENTE: ["animals.mothers.view"],
  DESTETE_URGENTE: ["animals.mothers.view"],
  MADRE_VACIA: ["animals.mothers.view"],
  HEAT_EXPECTED: ["animals.mothers.view"],
  LOTE_LISTO: ["batches.lots.view", "sales.quick.view", "sales.orders.view"],
  LOTE_ESTANCIA: ["batches.lots.view"],
  STOCK_LOW: ["warehouse.stock.view", "warehouse.food.feed", "medicine.items.view"],
  LOT_EXPIRING: ["warehouse.stock.view", "medicine.items.view"],
  HEALTH_DUE: ["medicine.calendar.view"],
  WITHDRAWAL_ACTIVE: ["medicine.treatments.view", "sales.quick.view", "sales.orders.view", "sales.dispatch.view"],
  TASK_OVERDUE: ["tasks.list.view"],
};

export function visibleAlertTypes(can: (anyOf: string[]) => boolean): AlertType[] {
  return (Object.keys(ALERT_ACCESS) as AlertType[]).filter((t) => can(ALERT_ACCESS[t]));
}
