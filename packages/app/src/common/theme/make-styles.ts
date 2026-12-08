import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import type { Palette, Scheme } from '@/common/constants/theme';
import { useThemeContext } from '@/common/theme/theme-provider';

type NamedStyles<T> = StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>;

/**
 * `StyleSheet.create` con acceso a la paleta del esquema activo. Cada esquema se crea una sola vez.
 *
 *   const useStyles = makeStyles((c) => ({ card: { backgroundColor: c.surface } }));
 *   const s = useStyles();
 */
export function makeStyles<T extends NamedStyles<T>>(factory: (c: Palette, scheme: Scheme) => T) {
  const cache: Partial<Record<Scheme, T>> = {};
  return function useStyles(): T {
    const { colors, scheme } = useThemeContext();
    return useMemo(() => {
      if (!cache[scheme]) cache[scheme] = StyleSheet.create(factory(colors, scheme)) as T;
      return cache[scheme]!;
    }, [colors, scheme]);
  };
}
