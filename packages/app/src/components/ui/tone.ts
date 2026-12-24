import type { Palette } from '@/common/constants/theme';

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'accent';

/** Colores de primer plano / fondo suave para un tono semántico. */
export function toneColors(c: Palette, tone: Tone): { fg: string; bg: string } {
  switch (tone) {
    case 'primary':
      return { fg: c.primaryStrong, bg: c.primarySoft };
    case 'success':
      return { fg: c.success, bg: c.successSoft };
    case 'warning':
      return { fg: c.warning, bg: c.warningSoft };
    case 'danger':
      return { fg: c.danger, bg: c.dangerSoft };
    case 'info':
      return { fg: c.info, bg: c.infoSoft };
    case 'accent':
      return { fg: c.accent, bg: c.accentSoft };
    default:
      return { fg: c.textMuted, bg: c.surfaceMuted };
  }
}
