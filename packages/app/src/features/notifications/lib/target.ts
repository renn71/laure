import type { Href } from 'expo-router';

export type NoticeData = { type?: string; taskId?: string; alertId?: string } | null | undefined;

/** A dónde lleva un aviso, tocado en la notificación del teléfono o en la bandeja de Avisos. */
export function noticeTarget(data: NoticeData): Href | null {
  if (!data) return null;
  if (data.type === 'task' || data.type === 'daily' || typeof data.taskId === 'string') return '/tasks' as Href;
  if (data.type === 'visits') return '/visitas' as Href;
  if (data.type === 'alert' || typeof data.alertId === 'string') return { pathname: '/monitor', params: { openAlerts: '1' } } as Href;
  return null;
}
