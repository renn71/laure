import { apiFetch } from "@/lib/api";

export type ServiceGroup = {
  id: string;
  code: string;
  startDate: string;
  endDate: string;
  served: number;
  gestating: number;
  lactating: number;
  weaned: number;
  failed: number;
  farrowingRatePct: number | null;
  avgBornAlive: number | null;
  avgWeaned: number | null;
  expectedFarrowFrom: string | null;
  mothers: { id: string; earTag: string; status: "OPEN" | "GESTATING" | "LACTATING" | "WEANED" | "FAILED" }[];
};

export async function listServiceGroups(farmId: string): Promise<ServiceGroup[]> {
  const res = await apiFetch(`/farms/${farmId}/service-groups`);
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<ServiceGroup[]>;
}
