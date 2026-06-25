import { useCallback, useEffect, useState } from 'react';

import { listAlerts } from './api';
import type { AlertSeverity } from '../types';

export type AlertsSummary = {
  total: number;
  bySeverity: Record<AlertSeverity, number>;
};

const EMPTY_SUMMARY: AlertsSummary = { total: 0, bySeverity: { HIGH: 0, MEDIUM: 0, LOW: 0 } };

export function useAlertsSummary(token: string | null, farmId: string | undefined) {
  const [summary, setSummary] = useState<AlertsSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(false);

  const refetch = useCallback(() => {
    if (!token || !farmId) return;
    setLoading(true);
    listAlerts(token, farmId)
      .then((alerts) => {
        const unread = alerts.filter((a) => !a.isRead);
        const bySeverity: Record<AlertSeverity, number> = { HIGH: 0, MEDIUM: 0, LOW: 0 };
        for (const a of unread) bySeverity[a.severity]++;
        setSummary({ total: unread.length, bySeverity });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token, farmId]);

  useEffect(() => {
    const timer = setTimeout(() => refetch(), 0);
    return () => clearTimeout(timer);
  }, [refetch]);

  return { ...summary, loading, refetch };
}
