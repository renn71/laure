import Svg, { Path } from 'react-native-svg';

import { useThemeContext } from '@/common/theme/theme-provider';

/** Isotipo Dehesa (misma geometría que el logo web en packages/web/components/brand/logo.tsx). `size` es el alto. */
export function LogoMark({ size = 40 }: { size?: number }) {
  const dark = useThemeContext().scheme === 'dark';
  return (
    <Svg width={size * 0.826} height={size} viewBox="22 10 195 236" accessibilityLabel="Dehesa">
      <Path
        fill={dark ? '#FFFFFF' : '#12264F'}
        d="M62 10H100V33H62ZM62 91H100V246H62Z"
      />
      <Path
        fill={dark ? '#FF7354' : '#F0583A'}
        d="M22 43H126A91 91 0 0 1 126 225H110V187H126A53 53 0 0 0 126 81H22ZM22 187H52V225H22Z"
      />
    </Svg>
  );
}
