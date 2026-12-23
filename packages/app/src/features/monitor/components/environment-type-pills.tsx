import { Spacing } from '@/common/constants/theme';
import { ChipGroup } from '@/components/ui/chip';
import type { EnvironmentType } from '@/features/monitor/types';
import { ENV_TYPE_LABELS, ENV_TYPES } from '@/features/monitor/types';

export function EnvironmentTypePills({ selectedType, onChange }: { selectedType: EnvironmentType; onChange: (type: EnvironmentType) => void }) {
  return (
    <ChipGroup<EnvironmentType>
      scroll
      value={selectedType}
      onChange={(t) => t && onChange(t)}
      options={ENV_TYPES.map((t) => ({ value: t, label: ENV_TYPE_LABELS[t] }))}
      style={{ marginHorizontal: -Spacing.four, paddingLeft: Spacing.four, paddingVertical: Spacing.two, flexGrow: 0 }}
    />
  );
}
