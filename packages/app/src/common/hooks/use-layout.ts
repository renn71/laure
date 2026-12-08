import { useWindowDimensions } from 'react-native';

export type SizeClass = 'compact' | 'medium' | 'expanded';

/**
 * Clases de tamaño por ancho de ventana (mismos cortes que Material 3):
 * - compact  < 600  → teléfono
 * - medium   600–899 → tablet vertical / teléfono plegable
 * - expanded ≥ 900  → tablet horizontal
 */
export function useLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const size: SizeClass = width >= 900 ? 'expanded' : width >= 600 ? 'medium' : 'compact';
  const isTablet = size !== 'compact';
  const landscape = width > height;
  return {
    width,
    height,
    fontScale,
    size,
    isTablet,
    landscape,
    /** Margen lateral de pantalla. */
    gutter: size === 'compact' ? 16 : 24,
    /** Columnas sugeridas para grillas de tarjetas. */
    columns: size === 'expanded' ? 3 : size === 'medium' ? 2 : 1,
    /** Panel lateral de detalle (lista + ficha lado a lado). */
    splitView: size === 'expanded',
  };
}
