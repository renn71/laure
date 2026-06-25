import { ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import type { BatchRow } from '@/features/monitor/types';

export function UnassignedBatches({ batches }: { batches: BatchRow[] }) {
  if (batches.length === 0) return null;
  return (
    <View style={styles.unassignedContainer}>
      <Text style={styles.sectionLabel}>LOTES SIN JAULA</Text>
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
  sectionLabel: {
    fontSize: 10,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#94a3b8',
    letterSpacing: 1.2,
  },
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
    borderColor: '#bfdbfe',
    backgroundColor: '#eff6ff',
    gap: 3,
  },
  batchCode: {
    fontSize: 13,
    fontFamily: 'GeistMono_700Bold',
    color: '#1e40af',
  },
  batchCount: {
    fontSize: 12,
    fontFamily: 'GeistMono_500Medium',
    color: '#3b82f6',
  },
  batchWeight: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#60a5fa',
  },
});
