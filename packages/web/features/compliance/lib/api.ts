import { apiFetch, readJson } from "@/lib/api";

export type FarmProfile = {
  name: string;
  city: string;
  department: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  senasagCode: string | null;
  senasagExpiresAt: string | null;
  nit: string | null;
  ownerName: string | null;
  vetName: string | null;
  vetAccreditation: string | null;
  sows: number;
  category: { category: number; label: string } | null;
  departments: string[];
};

export type ProductionSettings = {
  gestationDays: number;
  weaningTaskDays: number;
  weaningUrgentDays: number;
  idleMotherDays: number;
  weighEveryDays: number;
  saleWeightKg: number;
  ironDay: number;
  castrationDay: number;
  giltServiceAgeDays: number;
  quarantineDays: number;
  rationKgPerDay: Record<"NURSERY" | "REARING" | "GROWING" | "FINISHING", number>;
  activePhases: string[];
  maxStayDays: Record<"NURSERY" | "REARING" | "GROWING" | "FINISHING", number>;
  targets: Record<
    "weanedPerMotherPerYear" | "farrowingRatePct" | "preWeaningMortalityPct" | "nonProductiveDays" | "farrowingIntervalDays",
    number
  >;
};

export type Visitor = {
  id: string;
  visitorName: string;
  company: string | null;
  vehiclePlate: string | null;
  purpose: string;
  disinfected: boolean;
  enteredAt: string;
  exitedAt: string | null;
  /** La cerró el sistema al terminar el día. */
  autoExit: boolean;
};

export const LOG_TYPES = {
  CLEANING_DISINFECTION: "Limpieza y desinfección",
  PEST_CONTROL: "Control de plagas",
  CARCASS_DISPOSAL: "Disposición de mortalidad",
  WASTE_MANAGEMENT: "Manejo de residuos",
  DISEASE_SUSPICION: "Sospecha de enfermedad",
} as const;

export type LogType = keyof typeof LOG_TYPES;

export type BiosecurityLog = {
  id: string;
  type: LogType;
  occurredAt: string;
  area: string | null;
  method: string | null;
  quantity: string | null;
  responsible: string | null;
  description: string | null;
  notifiedAt: string | null;
};

export type HerdReport = {
  month: string;
  opening: number;
  births: number;
  purchases: number;
  registrations: number;
  deaths: number;
  sales: number;
  culls: number;
  closing: number;
};

export type InventoryLot = { id: string; itemId: string; lotNumber: string; quantity: number; expiresAt: string; item: { name: string; unit: string }; warehouse: { id: string; name: string } | null };

const base = (farmId: string, path: string) => `/farms/${farmId}${path}`;
const get = async <T>(farmId: string, path: string) => readJson<T>(await apiFetch(base(farmId, path)));
const send = async <T>(farmId: string, path: string, method: string, json?: unknown) =>
  readJson<T>(await apiFetch(base(farmId, path), { method, json }));

export const getProfile = (f: string) => get<FarmProfile>(f, "/profile");
export const saveProfile = (f: string, body: Record<string, unknown>) => send<FarmProfile>(f, "/profile", "PATCH", body);
export const getProductionSettings = (f: string) =>
  get<{ settings: ProductionSettings; defaults: ProductionSettings }>(f, "/production-settings");
export const saveProductionSettings = (f: string, body: ProductionSettings) =>
  send<{ settings: ProductionSettings }>(f, "/production-settings", "PATCH", body);

export const listVisitors = (f: string) => get<Visitor[]>(f, "/biosecurity/visitors");
export const createVisitor = (f: string, body: Record<string, unknown>) =>
  send<Visitor & { warning: string | null }>(f, "/biosecurity/visitors", "POST", body);
export const closeVisit = (f: string, id: string) => send(f, `/biosecurity/visitors/${id}/exit`, "POST");
export const listLogs = (f: string) => get<BiosecurityLog[]>(f, "/biosecurity/logs");
export const createLog = (f: string, body: Record<string, unknown>) => send(f, "/biosecurity/logs", "POST", body);
export const markNotified = (f: string, id: string) => send(f, `/biosecurity/logs/${id}/notified`, "POST");
export const deleteLog = (f: string, id: string) => send(f, `/biosecurity/logs/${id}`, "DELETE");

export const getHerdReport = (f: string, month: string) => get<HerdReport>(f, `/senasag/herd-report?month=${month}`);

export const listLots = (f: string) => get<InventoryLot[]>(f, "/inventory-lots");
export const createLot = (f: string, body: { itemId: string; lotNumber: string; expiresAt: string; quantity: number; warehouseId?: string }) =>
  send(f, "/inventory-lots", "POST", body);

export async function downloadFarmCsv(farmId: string, path: string, filename: string): Promise<void> {
  const res = await apiFetch(base(farmId, path));
  if (!res.ok) await readJson(res);
  const href = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(href);
}
