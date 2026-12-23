import { Banner } from '@/components/ui/feedback';

import { useAppUpdate, useAppVersion } from './app-update';

/** "Versión X disponible": baja el APK y abre el instalador con un toque. */
export function UpdateBanner() {
  const { info, updateAvailable } = useAppVersion();
  const { status, progress, error, start } = useAppUpdate();
  if (!updateAvailable || !info?.apkUrl || !info.latestVersion) return null;

  const busy = status === 'downloading' || status === 'installing';
  const sizeMb = info.size ? ` · ${(info.size / 1024 / 1024).toFixed(0)} MB` : '';
  const message =
    status === 'downloading'
      ? `Descargando… ${Math.round(progress * 100)}%`
      : status === 'installing'
        ? 'Abriendo el instalador…'
        : status === 'error'
          ? `${error}. Toca para reintentar.`
          : `${info.notes ?? 'Toca para actualizar.'}${sizeMb}`;

  return (
    <Banner
      tone="info"
      icon="refresh"
      title={`Versión ${info.latestVersion} disponible`}
      message={message}
      onPress={busy ? undefined : () => void start(info.apkUrl!, info.latestVersion!)}
    />
  );
}
