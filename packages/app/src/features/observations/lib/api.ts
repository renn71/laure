import AsyncStorage from '@react-native-async-storage/async-storage';

import { apiGet, apiPost } from '@/common/lib/api-client';
import type { ObservationPayload } from '../types';

/** Pasa por el outbox común: sin red queda en cola y se lanza `QueuedOfflineError`. */
export async function postObservation(token: string, payload: ObservationPayload): Promise<void> {
  const { farmId, ...body } = payload;
  await apiPost(token, `/farms/${farmId}/observations`, body);
}

export async function getAnimalById(token: string, farmId: string, id: string) {
  return apiGet<{ id: string; earTag: string; type: string; status: string; pen?: { id: string; code: string } | null }>(
    token,
    `/farms/${farmId}/animals/${encodeURIComponent(id)}`,
  );
}

export async function getPenByCode(token: string, farmId: string, code: string) {
  return apiGet<{ id: string; code: string; status: string; barnId?: string }>(
    token,
    `/farms/${farmId}/pens/by-code/${encodeURIComponent(code)}`,
  );
}

/**
 * La app tenía una cola propia de observaciones (`greeet_pending_observations`). Se vacía una vez
 * reenviándolas por el outbox común; las que no tengan red quedan en ese outbox.
 */
const LEGACY_KEY = 'greeet_pending_observations';

export async function migrateLegacyObservationQueue(token: string): Promise<void> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(LEGACY_KEY);
  } catch {
    return;
  }
  if (!raw) return;
  await AsyncStorage.removeItem(LEGACY_KEY);
  let items: (ObservationPayload & { _localId?: string })[] = [];
  try {
    items = JSON.parse(raw);
  } catch {
    return;
  }
  for (const { _localId: _ignored, ...payload } of items) {
    await postObservation(token, payload).catch(() => undefined);
  }
}
