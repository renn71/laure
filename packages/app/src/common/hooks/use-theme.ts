import type { Palette } from '@/common/constants/theme';
import { useThemeContext } from '@/common/theme/theme-provider';

/** Paleta del esquema activo. */
export function useTheme(): Palette {
  return useThemeContext().colors;
}
