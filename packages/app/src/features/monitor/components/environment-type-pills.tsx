import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import type { EnvironmentType } from '@/features/monitor/types';
import { ENV_TYPE_LABELS, ENV_TYPES } from '@/features/monitor/types';

export function EnvironmentTypePills({
  selectedType,
  onChange,
}: {
  selectedType: EnvironmentType;
  onChange: (type: EnvironmentType) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typePillsScroll}>
      <View style={styles.typePillsRow}>
        {ENV_TYPES.map((type) => {
          const isSelected = selectedType === type;
          return (
            <Pressable
              key={type}
              onPress={() => onChange(type)}
              style={[styles.typePill, isSelected && styles.typePillSelected]}>
              <Text style={[styles.typePillText, isSelected && styles.typePillTextSelected]}>
                {ENV_TYPE_LABELS[type]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  typePillsScroll: { marginHorizontal: -Spacing.four },
  typePillsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  typePill: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  typePillSelected: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  typePillText: {
    fontSize: 13,
    fontFamily: 'GeistMono_500Medium',
    color: '#475569',
  },
  typePillTextSelected: {
    color: '#ffffff',
  },
});
