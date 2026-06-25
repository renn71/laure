import { useColorScheme } from 'react-native';

import { StatusColors } from '@/common/constants/theme';

export function useStatusColors() {
  const scheme = useColorScheme();
  return StatusColors[scheme === 'unspecified' ? 'light' : scheme ?? 'light'];
}
