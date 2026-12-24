import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Fonts, C, Spacing } from '@/common/constants/theme';
import type { PhaseReferenceRow } from '../content/reference-data';

export function PhaseReferenceCard({ phase }: { phase: PhaseReferenceRow }) {
  return (
    <View style={s.phaseCard}>
      <Text style={s.phaseTitle}>{phase.phase}</Text>
      <View style={s.table}>
        {phase.ageRange && (
          <View style={s.row}>
            <Text style={s.label}>Edad</Text>
            <Text style={s.value}>{phase.ageRange}</Text>
          </View>
        )}
        {phase.weightRange && (
          <View style={s.row}>
            <Text style={s.label}>Peso</Text>
            <Text style={s.value}>{phase.weightRange}</Text>
          </View>
        )}
        {phase.duration && (
          <View style={s.row}>
            <Text style={s.label}>Duración</Text>
            <Text style={s.value}>{phase.duration}</Text>
          </View>
        )}
        {phase.dailyGainG != null && (
          <View style={s.row}>
            <Text style={s.label}>Ganancia diaria</Text>
            <Text style={s.value}>{phase.dailyGainG} g/día</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function ReferenceTable({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <View style={s.phaseCard}>
      {rows.map((row) => (
        <View key={row.label} style={s.row}>
          <Text style={s.label} numberOfLines={2}>{row.label}</Text>
          <Text style={s.value} numberOfLines={2}>{row.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function ReferenceList({ items }: { items: string[] }) {
  return (
    <View style={[s.phaseCard, s.list]}>
      {items.map((item) => (
        <View key={item} style={s.listRow}>
          <View style={s.bullet} />
          <Text style={s.listText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  phaseCard: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    backgroundColor: C.surface,
    padding: Spacing.three,
    gap: 4,
  },
  phaseTitle: {
    fontSize: 13,
    fontFamily: Fonts.bold,
    color: C.text,
  },
  table: {
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingVertical: 2,
  },
  label: {
    flex: 1.2,
    fontSize: 12,
    fontFamily: Fonts.medium,
    color: C.textMuted,
  },
  value: {
    flex: 1,
    fontSize: 12,
    fontFamily: Fonts.semibold,
    color: C.text,
    textAlign: 'right',
  },
  list: {
    gap: Spacing.two,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.primaryStrong,
    marginTop: 6,
  },
  listText: {
    flex: 1,
    fontSize: 13,
    fontFamily: Fonts.sans,
    color: C.text,
    lineHeight: 18,
  },
});
