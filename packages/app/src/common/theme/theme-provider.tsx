import { colorScheme as nativewindScheme } from 'nativewind';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';

import { C, type Palette, type Scheme } from '@/common/constants/theme';

type ThemeContextValue = { scheme: Scheme; colors: Palette };

const LIGHT: ThemeContextValue = { scheme: 'light', colors: C };
const ThemeContext = createContext<ThemeContextValue>(LIGHT);

/** La app es siempre clara, aunque el teléfono esté en modo oscuro (también teclado y selectores). */
export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (Platform.OS === 'web') nativewindScheme.set('light');
    else Appearance.setColorScheme('light');
  }, []);
  return <ThemeContext.Provider value={LIGHT}>{children}</ThemeContext.Provider>;
}

export function useThemeContext(): ThemeContextValue {
  return useContext(ThemeContext);
}
