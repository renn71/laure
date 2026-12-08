import type { Scheme } from '@/common/constants/theme';
import { useThemeContext } from '@/common/theme/theme-provider';

/** Esquema efectivo ('light' | 'dark'), respetando la preferencia elegida en la app. */
export function useColorScheme(): Scheme {
  return useThemeContext().scheme;
}
