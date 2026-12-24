/**
 * Tokens de diseño de Desa campo. Todo color de pantalla sale de aquí (vía `useTheme()` /
 * `makeStyles`) o de `C`, sin hex sueltos en los componentes.
 * Las variables de `global.css` (NativeWind) usan los mismos valores.
 */

import '@/global.css';

export type Scheme = 'light';

export type Palette = {
  /** Fondo de pantalla (gris azulado / azul noche). */
  background: string;
  /** Tarjetas, sheets, inputs. */
  surface: string;
  /** Superficie hundida: chips sin seleccionar, filas alternas, celdas vacías. */
  surfaceMuted: string;
  /** Superficie presionada / seleccionada. */
  surfacePressed: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  /** Celeste pastel, solo de fondo: encima va `onPrimary`. */
  primary: string;
  primaryPressed: string;
  /** Azul para texto, íconos, bordes activos e indicadores. */
  primaryStrong: string;
  primarySoft: string;
  onPrimary: string;
  /** Texto sobre coral o rojo. */
  onAccent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  /** Coral de la marca (secundario). */
  accent: string;
  accentSoft: string;
  overlay: string;
  shadow: string;
  /** Escena 3D. */
  ground: string;
  sky: string;
  // Alias de las claves antiguas (ThemedText / ThemedView / hint-row).
  backgroundElement: string;
  backgroundSelected: string;
  textSecondary: string;
};

/** La app es solo clara: se usa al sol y en galpones, donde el modo oscuro se lee peor. */
const light: Palette = {
  background: '#F2F6FB',
  surface: '#FFFFFF',
  surfaceMuted: '#EAF1F8',
  surfacePressed: '#DAE7F5',
  border: '#E0E9F3',
  borderStrong: '#C5D4E5',
  text: '#0A1F3D',
  textMuted: '#4F627B',
  textSubtle: '#72849B',
  primary: '#A8CFF5',
  primaryPressed: '#8FBFEE',
  primaryStrong: '#2A6BB0',
  primarySoft: '#EAF4FD',
  onPrimary: '#0A1F3D',
  onAccent: '#FFFFFF',
  success: '#0B8F55',
  successSoft: '#DDF7EA',
  warning: '#B45F00',
  warningSoft: '#FFF0D6',
  danger: '#DB2B39',
  dangerSoft: '#FFE6E8',
  info: '#0B79C4',
  infoSoft: '#DFF2FF',
  accent: '#F0492B',
  accentSoft: '#FFE9E3',
  overlay: 'rgba(10,31,61, 0.5)',
  shadow: '#0A1F3D',
  ground: '#D3D9E6',
  sky: '#EAEEF6',
  backgroundElement: '#EAF1F8',
  backgroundSelected: '#DAE7F5',
  textSecondary: '#4F627B',
};

/** Paleta para estilos fuera de un componente (`StyleSheet.create`). Es la misma que da `useTheme()`. */
export const C = light;

export const Palettes: Record<Scheme, Palette> = { light };

/** Compatibilidad con el código anterior (`Colors.light.text`, etc.). */
export const Colors = Palettes;

export type ThemeColor = keyof Palette;

export type StatusColorKey =
  | 'motherAlive'
  | 'motherGestating'
  | 'motherLactating'
  | 'motherWeanReady'
  | 'motherOther'
  | 'occupied'
  | 'empty'
  | 'maintenance';

type StatusColorTokens = Record<StatusColorKey, { bg: string; border: string; accent: string }>;

// Los acentos coinciden con ISO_COLOR (@greeet/shared) para que plano 2D, isométrico y 3D
// usen el mismo color por estado de jaula.
export const StatusColors: Record<Scheme, StatusColorTokens> = {
  light: {
    motherAlive:     { bg: '#D3F8DF', border: '#D3F8DF', accent: '#0E7A3C' },
    motherGestating: { bg: '#FFE9A8', border: '#FFE9A8', accent: '#8A5200' },
    motherLactating: { bg: '#D2E5FF', border: '#D2E5FF', accent: '#0A56AE' },
    motherWeanReady: { bg: '#E6D3FF', border: '#E6D3FF', accent: '#6B2FC0' },
    motherOther:     { bg: '#FFD9DD', border: '#FFD9DD', accent: '#B81E3A' },
    occupied:        { bg: '#D2E5FF', border: '#D2E5FF', accent: '#0A56AE' },
    empty:           { bg: '#ECF2F8', border: '#ECF2F8', accent: '#617287' },
    maintenance:     { bg: '#DAE3EC', border: '#DAE3EC', accent: '#45586F' },
  },
};

export type AlertSeverityKey = 'LOW' | 'MEDIUM' | 'HIGH';

type AlertSeverityTokens = Record<AlertSeverityKey, { bg: string; border: string; text: string }>;

export const AlertSeverityColors: Record<Scheme, AlertSeverityTokens> = {
  light: {
    LOW:    { bg: light.surfaceMuted, border: light.border, text: light.textMuted },
    MEDIUM: { bg: light.warningSoft, border: '#F1CF7C', text: light.warning },
    HIGH:   { bg: light.dangerSoft, border: '#F2AFA8', text: light.danger },
  },
};

/**
 * Familias cargadas en `app/_layout.tsx`. En Android el peso de una fuente personalizada
 * no se elige con `fontWeight`, así que cada peso es su propia familia.
 */
export const Fonts = {
  sans: 'Montserrat_500Medium',
  medium: 'Montserrat_600SemiBold',
  semibold: 'Montserrat_600SemiBold',
  bold: 'Montserrat_700Bold',
  /** Títulos y números grandes. */
  display: 'SpaceGrotesk_700Bold',
} as const;

/** Escala tipográfica: títulos y cifras en Space Grotesk, texto en Montserrat. Montserrat es ancha: con estos tamaños entra más sin perder lectura. */
export const Type = {
  display: { fontSize: 24, lineHeight: 29, fontFamily: Fonts.display, letterSpacing: -0.6 },
  title: { fontSize: 20, lineHeight: 25, fontFamily: Fonts.display, letterSpacing: -0.4 },
  heading: { fontSize: 15, lineHeight: 20, fontFamily: Fonts.display, letterSpacing: -0.2 },
  body: { fontSize: 14, lineHeight: 20, fontFamily: Fonts.sans },
  bodyStrong: { fontSize: 14, lineHeight: 20, fontFamily: Fonts.semibold },
  label: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.medium },
  caption: { fontSize: 11, lineHeight: 15, fontFamily: Fonts.medium },
  /** Números grandes (pesos, conteos). */
  metric: { fontSize: 24, lineHeight: 28, fontFamily: Fonts.display, letterSpacing: -0.6 },
  code: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.semibold },
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 14,
  four: 16,
  five: 28,
  six: 56,
} as const;

export const Radius = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

/** Objetivo táctil mínimo (Material recomienda 48 dp). */
export const TouchTarget = 48;

/** La barra de pestañas ocupa su propio lugar: no tapa el contenido. */
export const BottomTabInset = 0;
export const MaxContentWidth = 1100;
/** Ancho máximo de formularios y listas de una sola columna. */
export const MaxReadableWidth = 720;

/** Las hojas van por encima de todo: en Android, los botones con `elevation` taparían una hoja sin ella. */
export const SHEET_LAYER = { zIndex: 50, elevation: 50 } as const;
