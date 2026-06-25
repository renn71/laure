import { getApiUrl } from '@/common/lib/api-url';
import type { ObservationPayload } from '../types';

export async function postObservation(token: string, payload: ObservationPayload): Promise<void> {
  const { farmId, ...body } = payload;
  const res = await fetch(`${getApiUrl()}/farms/${farmId}/observations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(j.error ?? `HTTP ${res.status}`);
  }
}

export async function syncQueue(
  token: string,
  queue: import('../types').PendingObservation[],
  onSynced: (localId: string) => Promise<void>,
): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  let failed = 0;
  for (const obs of queue) {
    const { _localId, ...payload } = obs;
    try {
      await postObservation(token, payload);
      await onSynced(_localId);
      synced++;
    } catch {
      failed++;
    }
  }
  return { synced, failed };
}

export async function getAnimalById(token: string, farmId: string, id: string) {
  const res = await fetch(`${getApiUrl()}/farms/${farmId}/animals/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Animal no encontrado');
  return res.json() as Promise<{ id: string; earTag: string; type: string; status: string; pen?: { code: string } | null }>;
}

export async function getPenByCode(token: string, farmId: string, code: string) {
  const res = await fetch(`${getApiUrl()}/farms/${farmId}/pens/by-code/${encodeURIComponent(code)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Jaula no encontrada');
  return res.json() as Promise<{ id: string; code: string; status: string }>;
}
