import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'greeet_access_token';

export async function getAccessToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(KEY);
  }
  try {
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return AsyncStorage.getItem(KEY);
  }
}

export async function setAccessToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(KEY, token);
    return;
  }
  try {
    await SecureStore.setItemAsync(KEY, token);
    return;
  } catch {
    await AsyncStorage.setItem(KEY, token);
  }
}

export async function clearAccessToken(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(KEY);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(KEY);
    return;
  } catch {
    await AsyncStorage.removeItem(KEY);
  }
}
