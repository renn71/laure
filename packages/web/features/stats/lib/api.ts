import { apiFetch } from "@/lib/api";

export type FarmStats = {
  animals: {
    totalMothers: number;
    gestating: number;
    lactating: number;
    open: number;
    totalBoars: number;
  };
  batches: {
    nursery: number;
    rearing: number;
    finishing: number;
    total: number;
  };
  alerts: { unread: number };
  mortality: { last30d: number };
};

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function getFarmStats(farmId: string): Promise<FarmStats> {
  return json(await apiFetch(`/farms/${farmId}/stats`));
}
