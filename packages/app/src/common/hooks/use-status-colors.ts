import { AlertSeverityColors, StatusColors } from '@/common/constants/theme';
import { useColorScheme } from '@/common/hooks/use-color-scheme';

export function useStatusColors() {
  return StatusColors[useColorScheme()];
}

export function useSeverityColors() {
  return AlertSeverityColors[useColorScheme()];
}
