import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PendingObservation } from '../types';

const KEY = 'greeet_pending_observations';

export async function enqueue(obs: Omit<PendingObservation, '_localId'>): Promise<void> {
  const raw = await AsyncStorage.getItem(KEY);
  const queue: PendingObservation[] = raw ? (JSON.parse(raw) as PendingObservation[]) : [];
  queue.push({ ...obs, _localId: `${Date.now()}-${Math.random().toString(36).slice(2)}` });
  await AsyncStorage.setItem(KEY, JSON.stringify(queue));
}

export async function getQueue(): Promise<PendingObservation[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as PendingObservation[]) : [];
}

export async function removeFromQueue(localId: string): Promise<void> {
  const raw = await AsyncStorage.getItem(KEY);
  const queue: PendingObservation[] = raw ? (JSON.parse(raw) as PendingObservation[]) : [];
  await AsyncStorage.setItem(KEY, JSON.stringify(queue.filter((o) => o._localId !== localId)));
}

export async function clearQueue(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
