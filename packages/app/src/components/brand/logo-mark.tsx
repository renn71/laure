import Svg, { Circle, Path } from 'react-native-svg';

/** Isotipo Desa: una d de un solo trazo que termina en la colita del cerdo (misma geometría que packages/web/components/brand/logo.tsx). `size` es el alto. */
export function LogoMark({ size = 40, onDark }: { size?: number; /** Sobre fondo azul u oscuro: blanco. */ onDark?: boolean }) {
  const color = onDark ? '#FFFFFF' : '#0A1F3D';
  if (size < 36) {
    return (
      <Svg width={size * 0.833} height={size} viewBox="18 10 200 240" accessibilityLabel="Desa">
        <Path
          fill="none" stroke={color} strokeWidth={36} strokeLinecap="round"
          d="M200 28V150A82 82 0 0 1 36 150A74 74 0 0 1 110 76A36 36 0 0 1 146 112A30 30 0 0 1 116 142"
        />
        <Circle cx={116} cy={144} r={26} fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size * 0.838} height={size} viewBox="20 14 196 234" accessibilityLabel="Desa">
      <Path
        fill="none" stroke={color} strokeWidth={28} strokeLinecap="round"
        d="M202 28V150A84 84 0 0 1 34 150A78 78 0 0 1 112 72A48 48 0 0 1 160 120A36 36 0 0 1 124 156"
      />
      <Circle cx={122} cy={154} r={22} fill={color} />
    </Svg>
  );
}
