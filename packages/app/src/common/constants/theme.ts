/**
 * Tokens de diseño de Dehesa campo. Todo color de pantalla sale de aquí (vía `useTheme()` /
 * `makeStyles`) para que el modo claro y oscuro funcionen sin hex sueltos en los componentes.
 * Las variables de `global.css` (NativeWind) usan los mismos valores.
 */

import '@/global.css';

import { Platform } from 'react-native';

export type Scheme = 'light' | 'dark';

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
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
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

const light: Palette = {
  background: '#F5F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEFF6',
  surfacePressed: '#E0E5F0',
  border: '#DFE3ED',
  borderStrong: '#C5CCDC',
  text: '#17213A',
  textMuted: '#59627A',
  textSubtle: '#858DA2',
  primary: '#1D3F94',
  primaryPressed: '#152F70',
  primarySoft: '#E3EAF9',
  onPrimary: '#FFFFFF',
  success: '#2F7D4F',
  successSoft: '#E2F1E7',
  warning: '#A86A12',
  warningSoft: '#FBEFD6',
  danger: '#C0352B',
  dangerSoft: '#FBE4E1',
  info: '#2F6690',
  infoSoft: '#E1ECF5',
  accent: '#D4432A',
  accentSoft: '#FDE8E3',
  overlay: 'rgba(20, 24, 21, 0.45)',
  shadow: '#12264F',
  ground: '#D3D9E6',
  sky: '#EAEEF6',
  backgroundElement: '#ECEFF6',
  backgroundSelected: '#E0E5F0',
  textSecondary: '#59627A',
};

const dark: Palette = {
  background: '#0E1220',
  surface: '#171C2C',
  surfaceMuted: '#20263A',
  surfacePressed: '#2A3148',
  border: '#2B3247',
  borderStrong: '#3F4862',
  text: '#EEF1F8',
  textMuted: '#A5ADC2',
  textSubtle: '#7C859C',
  primary: '#4F7AE0',
  primaryPressed: '#3F67C6',
  primarySoft: '#1B2A50',
  onPrimary: '#FFFFFF',
  success: '#5FC38A',
  successSoft: '#16301F',
  warning: '#E8AE4C',
  warningSoft: '#352812',
  danger: '#F2766B',
  dangerSoft: '#3A1916',
  info: '#73AEDD',
  infoSoft: '#142737',
  accent: '#FF8A6E',
  accentSoft: '#3B1F1A',
  overlay: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
  ground: '#252B3D',
  sky: '#141929',
  backgroundElement: '#20263A',
  backgroundSelected: '#2A3148',
  textSecondary: '#A5ADC2',
};

export const Palettes: Record<Scheme, Palette> = { light, dark };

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
    motherAlive:     { bg: '#EAF7EE', border: '#9AD9AE', accent: '#1F8A4C' },
    motherGestating: { bg: '#FDF4DF', border: '#F1CF7C', accent: '#B7740C' },
    motherLactating: { bg: '#E7F0FB', border: '#A9C8EE', accent: '#2563B5' },
    motherWeanReady: { bg: '#F4ECFB', border: '#D4B8F0', accent: '#7A3FC4' },
    motherOther:     { bg: '#FCE9EB', border: '#F3A7B1', accent: '#C42645' },
    occupied:        { bg: '#E7F0FB', border: '#A9C8EE', accent: '#2563B5' },
    empty:           { bg: '#F3F1EC', border: '#DDD8CD', accent: '#8A928C' },
    maintenance:     { bg: '#FDF4DF', border: '#F1CF7C', accent: '#B7740C' },
  },
  dark: {
    motherAlive:     { bg: '#13281B', border: '#22623B', accent: '#4ADE80' },
    motherGestating: { bg: '#2C230D', border: '#8A6512', accent: '#FBBF24' },
    motherLactating: { bg: '#10213A', border: '#24508E', accent: '#60A5FA' },
    motherWeanReady: { bg: '#25133A', border: '#5F3394', accent: '#C084FC' },
    motherOther:     { bg: '#2E1218', border: '#8E2F40', accent: '#FB7185' },
    occupied:        { bg: '#10213A', border: '#24508E', accent: '#60A5FA' },
    empty:           { bg: '#1E211E', border: '#343934', accent: '#7A817B' },
    maintenance:     { bg: '#2C230D', border: '#8A6512', accent: '#FCD34D' },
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
  dark: {
    LOW:    { bg: dark.surfaceMuted, border: dark.border, text: dark.textMuted },
    MEDIUM: { bg: dark.warningSoft, border: '#8A6512', text: dark.warning },
    HIGH:   { bg: dark.dangerSoft, border: '#8E2F2A', text: dark.danger },
  },
};

/**
 * Familias cargadas en `app/_layout.tsx`. En Android el peso de una fuente personalizada
 * no se elige con `fontWeight`, así que cada peso es su propia familia.
 */
export const Fonts = Platform.select({
  web: {
    sans: 'Geist_400Regular, system-ui, sans-serif',
    medium: 'Geist_500Medium, system-ui, sans-serif',
    semibold: 'Geist_600SemiBold, system-ui, sans-serif',
    bold: 'Geist_700Bold, system-ui, sans-serif',
    serif: 'Geist_400Regular, system-ui, sans-serif',
    rounded: 'Geist_400Regular, system-ui, sans-serif',
    mono: 'GeistMono_400Regular, ui-monospace, monospace',
    monoMedium: 'GeistMono_500Medium, ui-monospace, monospace',
    monoSemibold: 'GeistMono_600SemiBold, ui-monospace, monospace',
    monoBold: 'GeistMono_700Bold, ui-monospace, monospace',
  },
  default: {
    sans: 'Geist_400Regular',
    medium: 'Geist_500Medium',
    semibold: 'Geist_600SemiBold',
    bold: 'Geist_700Bold',
    serif: 'Geist_400Regular',
    rounded: 'Geist_400Regular',
    mono: 'GeistMono_400Regular',
    monoMedium: 'GeistMono_500Medium',
    monoSemibold: 'GeistMono_600SemiBold',
    monoBold: 'GeistMono_700Bold',
  },
});

/** Escala tipográfica (base 16, legible con guantes y al sol). */
export const Type = {
  display: { fontSize: 28, lineHeight: 34, fontFamily: Fonts.bold },
  title: { fontSize: 22, lineHeight: 28, fontFamily: Fonts.bold },
  heading: { fontSize: 18, lineHeight: 24, fontFamily: Fonts.semibold },
  body: { fontSize: 16, lineHeight: 22, fontFamily: Fonts.sans },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontFamily: Fonts.semibold },
  label: { fontSize: 14, lineHeight: 18, fontFamily: Fonts.medium },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: Fonts.medium },
  /** Números grandes (pesos, conteos). */
  metric: { fontSize: 26, lineHeight: 30, fontFamily: Fonts.monoSemibold },
  code: { fontSize: 14, lineHeight: 18, fontFamily: Fonts.monoMedium },
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

/** Objetivo táctil mínimo (Material recomienda 48 dp). */
export const TouchTarget = 48;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 1100;
/** Ancho máximo de formularios y listas de una sola columna. */
export const MaxReadableWidth = 720;
