import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { Fonts, C, Spacing } from '@/common/constants/theme';
import { BarnChipSkeleton } from '@/features/monitor/components/skeletons';
import type { BarnSummary } from '@/features/monitor/types';

export function BarnSelector({
  envLabel,
  barns,
  loading,
  selectedBarnId,
  onSelect,
}: {
  envLabel: string | null;
  barns: BarnSummary[];
  loading: boolean;
  selectedBarnId: string | null;
  onSelect: (barnId: string) => void;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>
        Galpones{envLabel ? ` de ${envLabel}` : ''}
      </Text>

      {loading && barns.length === 0 ? (
        <BarnChipSkeleton />
      ) : barns.length === 0 ? (
        <Text style={styles.emptyText}>Este ambiente no tiene galpones.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.barnChipRow}>
            {loading && (
              <ActivityIndicator size="small" color={C.textSubtle} style={styles.refetchIndicator} />
            )}
            {barns.map((barn) => (
              <Chip key={barn.id} label={barn.name ?? barn.code} count={barn._count.pens} selected={selectedBarnId === barn.id} onPress={() => onSelect(barn.id)} />
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  sectionLabel: { fontFamily: Fonts.display, fontSize: 14, lineHeight: 18, color: C.text },
  refetchIndicator: {
    alignSelf: 'center',
    marginRight: Spacing.one,
  },
  emptyText: {
    fontSize: 13,
    color: C.textSubtle,
    fontFamily: Fonts.sans,
    paddingVertical: Spacing.two,
  },

  barnChipRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: 2,
  },
});
