/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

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

export const StatusColors: { light: StatusColorTokens; dark: StatusColorTokens } = {
  light: {
    motherAlive:     { bg: '#f0fdf4', border: '#86efac', accent: '#16a34a' },
    motherGestating: { bg: '#fffbeb', border: '#fde68a', accent: '#d97706' },
    motherLactating: { bg: '#eff6ff', border: '#bfdbfe', accent: '#2563eb' },
    motherWeanReady: { bg: '#fdf4ff', border: '#e9d5ff', accent: '#7c3aed' },
    motherOther:     { bg: '#fff1f2', border: '#fda4af', accent: '#e11d48' },
    occupied:        { bg: '#eff6ff', border: '#bfdbfe', accent: '#2563eb' },
    empty:           { bg: '#f8fafc', border: '#e2e8f0', accent: '#94a3b8' },
    maintenance:     { bg: '#fffbeb', border: '#fde68a', accent: '#d97706' },
  },
  dark: {
    motherAlive:     { bg: '#0f2417', border: '#16653f', accent: '#4ade80' },
    motherGestating: { bg: '#2a2008', border: '#92660b', accent: '#fbbf24' },
    motherLactating: { bg: '#0e1f33', border: '#1d4f91', accent: '#60a5fa' },
    motherWeanReady: { bg: '#260f33', border: '#6b2fa0', accent: '#c084fc' },
    motherOther:     { bg: '#2a0f13', border: '#9f2c3c', accent: '#fb7185' },
    occupied:        { bg: '#0e1f33', border: '#1d4f91', accent: '#60a5fa' },
    empty:           { bg: '#1a1b1e', border: '#2e3135', accent: '#71717a' },
    maintenance:     { bg: '#2a2008', border: '#92660b', accent: '#fbbf24' },
  },
};

export type AlertSeverityKey = 'LOW' | 'MEDIUM' | 'HIGH';

type AlertSeverityTokens = Record<AlertSeverityKey, { bg: string; border: string; text: string }>;

export const AlertSeverityColors: { light: AlertSeverityTokens; dark: AlertSeverityTokens } = {
  light: {
    LOW:    { bg: '#f8fafc', border: '#e2e8f0', text: '#475569' },
    MEDIUM: { bg: '#fffbeb', border: '#fde68a', text: '#d97706' },
    HIGH:   { bg: '#fff1f2', border: '#fda4af', text: '#dc2626' },
  },
  dark: {
    LOW:    { bg: '#1a1b1e', border: '#2e3135', text: '#a1a1aa' },
    MEDIUM: { bg: '#2a2008', border: '#92660b', text: '#fbbf24' },
    HIGH:   { bg: '#2a0f13', border: '#9f2c3c', text: '#fb7185' },
  },
};

export const Fonts = Platform.select({
  default: {
    sans: 'GeistMono_400Regular',
    serif: 'GeistMono_400Regular',
    rounded: 'GeistMono_400Regular',
    mono: 'GeistMono_400Regular',
    monoMedium: 'GeistMono_500Medium',
    monoSemibold: 'GeistMono_600SemiBold',
    monoBold: 'GeistMono_700Bold',
  },
  web: {
    sans: 'var(--font-mono)',
    serif: 'var(--font-mono)',
    rounded: 'var(--font-mono)',
    mono: 'var(--font-mono)',
    monoMedium: 'var(--font-mono)',
    monoSemibold: 'var(--font-mono)',
    monoBold: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
