import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/** Cierra una hoja/modal con el botón "atrás" de Android en lugar de cambiar de pestaña. */
export function useBackToClose(onClose: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose, enabled]);
}
