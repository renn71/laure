import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** Isotipo Laurë (misma geometría que el logo web en packages/web/components/brand/logo.tsx). */
export function LogoMark({ size = 40, tile = true }: { size?: number; tile?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <LinearGradient id="laure-gold" x1="16" y1="50" x2="46" y2="12" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#B9761A" />
          <Stop offset="0.45" stopColor="#E6AC3C" />
          <Stop offset="1" stopColor="#FADB8C" />
        </LinearGradient>
        <LinearGradient id="laure-silver" x1="34" y1="34" x2="52" y2="16" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#A9C0B1" />
          <Stop offset="1" stopColor="#EEF4EF" />
        </LinearGradient>
        <LinearGradient id="laure-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#22543F" />
          <Stop offset="1" stopColor="#123026" />
        </LinearGradient>
      </Defs>
      {tile && <Rect width="64" height="64" rx="18" fill="url(#laure-bg)" />}
      <G transform="translate(-2.75 0.5)">
        <Path
          d="M18 14.5 Q18 12 20.5 12 H25.5 Q28 12 28 14.5 V41 H47.5 Q50 41 50 43.5 V48.5 Q50 51 47.5 51 H20.5 Q18 51 18 48.5 Z"
          fill="url(#laure-gold)"
        />
        <Path d="M20.5 13.2 H25.5" stroke="#FFF1C4" strokeWidth={1} strokeLinecap="round" opacity={0.7} />
        <Path d="M28 41 L18.6 50.4" stroke="#7A4A0C" strokeWidth={1} opacity={0.22} />
        <Path d="M33 35.5 C33.5 24.5 40.5 17.5 51.5 16.5 C51 27.5 44 34.5 33 35.5 Z" fill="url(#laure-silver)" />
        <Path
          d="M35 33.5 C39.5 28.5 44.5 23.5 49.5 18.5 M39.5 29 L39 25.6 M43.3 25.2 L43 22.2 M39.5 29 L42.6 29.4 M43.3 25.2 L46.2 25.4"
          stroke="#7E9A88"
          strokeWidth={0.85}
          fill="none"
          strokeLinecap="round"
          opacity={0.75}
        />
      </G>
    </Svg>
  );
}
