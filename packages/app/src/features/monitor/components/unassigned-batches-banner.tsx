import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Fonts, C, Spacing } from '@/common/constants/theme';
import type { BatchRow } from '@/features/monitor/types';

export function UnassignedBatches({ batches }: { batches: BatchRow[] }) {
  if (batches.length === 0) return null;
  return (
    <View style={styles.unassignedContainer}>
      <Text style={styles.sectionLabel}>Lotes sin jaula</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.unassignedRow}>
          {batches.map((b) => (
            <View key={b.id} style={styles.batchCard}>
              <Text style={styles.batchCode} numberOfLines={1}>
                {b.code}
              </Text>
              <Text style={styles.batchCount}>{b.currentQuantity} animales</Text>
              {b.avgCurrentWeightKg != null && (
                <Text style={styles.batchWeight}>{b.avgCurrentWeightKg.toFixed(1)} kg prom.</Text>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { fontFamily: Fonts.display, fontSize: 14, lineHeight: 18, color: C.text },
  unassignedContainer: {
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  unassignedRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: 2,
  },
  batchCard: {
    width: 140,
    padding: Spacing.three,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#B3D5F9',
    backgroundColor: C.primarySoft,
    gap: 3,
  },
  batchCode: {
    fontSize: 13,
    fontFamily: Fonts.bold,
    color: C.primaryStrong,
  },
  batchCount: {
    fontSize: 12,
    fontFamily: Fonts.medium,
    color: C.primaryStrong,
  },
  batchWeight: {
    fontSize: 11,
    fontFamily: Fonts.sans,
    color: C.primaryStrong,
  },
});
