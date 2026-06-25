import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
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
        GALPONES{envLabel ? ` · ${envLabel}` : ''}
      </Text>

      {loading && barns.length === 0 ? (
        <BarnChipSkeleton />
      ) : barns.length === 0 ? (
        <Text style={styles.emptyText}>Este ambiente no tiene galpones.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.barnChipRow}>
            {loading && (
              <ActivityIndicator size="small" color="#94a3b8" style={styles.refetchIndicator} />
            )}
            {barns.map((barn) => {
              const isSelected = selectedBarnId === barn.id;
              return (
                <Pressable
                  key={barn.id}
                  onPress={() => onSelect(barn.id)}
                  style={[styles.barnChip, isSelected && styles.barnChipSelected]}>
                  <Text style={[styles.barnChipText, isSelected && styles.barnChipTextSelected]}>
                    {barn.name ?? barn.code}
                  </Text>
                  <Text style={[styles.barnChipCount, isSelected && styles.barnChipCountSelected]}>
                    {barn._count.pens}
                  </Text>
                </Pressable>
              );
            })}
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
  sectionLabel: {
    fontSize: 10,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#94a3b8',
    letterSpacing: 1.2,
  },
  refetchIndicator: {
    alignSelf: 'center',
    marginRight: Spacing.one,
  },
  emptyText: {
    fontSize: 13,
    color: '#94a3b8',
    fontFamily: 'GeistMono_400Regular',
    paddingVertical: Spacing.two,
  },

  barnChipRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: 2,
  },
  barnChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  barnChipSelected: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  barnChipText: {
    fontSize: 13,
    fontFamily: 'GeistMono_500Medium',
    color: '#334155',
  },
  barnChipTextSelected: {
    color: '#ffffff',
  },
  barnChipCount: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#94a3b8',
  },
  barnChipCountSelected: {
    color: '#94a3b8',
  },
});
