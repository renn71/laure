import { useQuery } from '@tanstack/react-query';
import * as Application from 'expo-application';
import { File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { useState } from 'react';
import { Platform } from 'react-native';

import { getApiUrl } from '@/common/lib/api-url';

/**
 * Actualización de la app sin Play Store ni EAS (todo gratis, como liria): `pnpm --filter @greeet/app publish:apk`
 * sube el APK a la API; acá se pregunta por la última versión, se baja y se abre el instalador de Android.
 * La primera vez Android pide permitir "instalar apps de esta fuente"; después es un toque.
 */

export const APP_VERSION = Application.nativeApplicationVersion ?? '1.0.0';

export type AppVersionInfo = {
  latestVersion: string | null;
  versionCode: number | null;
  apkUrl: string | null;
  size: number | null;
  notes: string | null;
  publishedAt: string | null;
};

/** "1.2.10" es más nueva que "1.2.9". */
export function isNewer(latest: string, current: string): boolean {
  const a = latest.split('.').map((n) => Number(n) || 0);
  const b = current.split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

async function getAppVersionInfo(): Promise<AppVersionInfo> {
  const res = await fetch(`${getApiUrl()}/app-version`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as AppVersionInfo;
}

/** Última versión publicada y si es más nueva que la instalada (solo Android). */
export function useAppVersion() {
  const query = useQuery({
    queryKey: ['app-version'],
    queryFn: getAppVersionInfo,
    enabled: Platform.OS === 'android',
    staleTime: 6 * 60 * 60_000,
    retry: false,
  });
  const info = query.data;
  const updateAvailable = !!info?.latestVersion && !!info.apkUrl && isNewer(info.latestVersion, APP_VERSION);
  return { info, updateAvailable };
}

type Status = 'idle' | 'downloading' | 'installing' | 'error';

/** Baja el APK con progreso y abre el instalador de Android. */
export function useAppUpdate() {
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const start = async (apkUrl: string, version: string) => {
    if (status === 'downloading') return;
    setStatus('downloading');
    setProgress(0);
    setError(null);
    try {
      const dest = new File(Paths.cache, `laure-${version}.apk`);
      // Si quedó una descarga a medias o vieja, se baja de nuevo.
      if (dest.exists) dest.delete();
      const task = File.createDownloadTask(apkUrl, dest, {
        onProgress: ({ bytesWritten, totalBytes }) => {
          if (totalBytes > 0) setProgress(bytesWritten / totalBytes);
        },
      });
      const file = await task.downloadAsync();
      if (!file) throw new Error('Descarga cancelada');
      setStatus('installing');
      setProgress(1);
      await startActivityAsync('android.intent.action.VIEW', {
        data: file.contentUri,
        type: 'application/vnd.android.package-archive',
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
      });
      setStatus('idle');
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : 'No se pudo descargar la actualización');
    }
  };

  return { status, progress, error, start };
}
