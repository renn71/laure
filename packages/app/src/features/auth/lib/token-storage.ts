import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'greeet_access_token';

/**
 * El token vive en el almacén seguro del sistema (Keychain / Keystore). AsyncStorage (sin cifrar) solo se usa
 * en la versión web; en el teléfono únicamente se lee para migrar un token guardado por versiones anteriores.
 */
export async function getAccessToken(): Promise<string | null> {
  if (Platform.OS === 'web') return AsyncStorage.getItem(KEY);
  try {
    const secure = await SecureStore.getItemAsync(KEY);
    if (secure) return secure;
  } catch {
    // Almacén seguro no disponible: se intenta la migración.
  }
  const legacy = await AsyncStorage.getItem(KEY).catch(() => null);
  if (legacy) {
    try {
      await SecureStore.setItemAsync(KEY, legacy);
      await AsyncStorage.removeItem(KEY);
    } catch {
      // Se mantiene la copia antigua hasta el próximo inicio.
    }
  }
  return legacy;
}

export async function setAccessToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(KEY, token);
    return;
  }
  await SecureStore.setItemAsync(KEY, token);
}

export async function clearAccessToken(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(KEY);
    return;
  }
  await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
