import AsyncStorage from '@react-native-async-storage/async-storage';
import { colorScheme as nativewindScheme } from 'nativewind';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme as useRNColorScheme } from 'react-native';

import { Palettes, type Palette, type Scheme } from '@/common/constants/theme';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'greeet_theme_pref_v1';

type ThemeContextValue = {
  scheme: Scheme;
  colors: Palette;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyPreference(pref: ThemePreference): void {
  if (Platform.OS === 'web') {
    nativewindScheme.set(pref);
    return;
  }
  // En nativo se fuerza a nivel de Appearance: así lo siguen NativeWind, las pestañas nativas,
  // los teclados y los selectores del sistema.
  Appearance.setColorScheme(pref === 'system' ? 'unspecified' : pref);
}

/** Esquema claro/oscuro de la app: sigue al sistema salvo que el usuario elija uno en "Más". */
export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const system = useRNColorScheme();
  const [preference, setPref] = useState<ThemePreference>('system');

  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') {
          setPref(v);
          applyPreference(v);
        }
      })
      .catch(() => undefined);
  }, []);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPref(pref);
    applyPreference(pref);
    void AsyncStorage.setItem(STORAGE_KEY, pref).catch(() => undefined);
  }, []);

  const scheme: Scheme =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  const value = useMemo(
    () => ({ scheme, colors: Palettes[scheme], preference, setPreference }),
    [scheme, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;
  // Fuera del provider (tests, pantallas sueltas): solo claro.
  return { scheme: 'light', colors: Palettes.light, preference: 'system', setPreference: () => undefined };
}
