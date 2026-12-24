import { ISO_COLOR, isPenAttention } from '@greeet/shared/animals';
import type { ExpandedBarn, SitePlanItem } from '@greeet/shared/site-plan';
import { ScrollView, StyleSheet, View } from 'react-native';

import { C, Fonts, Radius, Spacing } from '@/common/constants/theme';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

const GAP = 2;
const CARD_W = 148;
const INNER = CARD_W - 24;

const LEGEND: [string, string][] = [
  ['Gestando', ISO_COLOR.motherGestating],
  ['Lactando', ISO_COLOR.motherLactating],
  ['Destetar', ISO_COLOR.motherWeanReady],
  ['Sin ciclo', ISO_COLOR.motherAlive],
  ['Vacía', C.border],
];

/** Cada galpón en miniatura: un cuadrito por jaula, en su lugar y con el color de su estado. */
export function PenMap({ barns, onOpen }: { barns: { item: SitePlanItem; inner: ExpandedBarn }[]; onOpen: (barnId: string) => void }) {
  return (
    <View style={{ gap: Spacing.two }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -Spacing.four }} contentContainerStyle={{ paddingHorizontal: Spacing.four, gap: Spacing.two }}>
        {barns.map(({ item, inner }) => <Barn key={item.id} item={item} inner={inner} onPress={() => item.refId && onOpen(item.refId)} />)}
      </ScrollView>
      <View style={s.legend}>
        {LEGEND.map(([label, color]) => (
          <View key={label} style={s.legendItem}>
            <View style={[s.dot, { backgroundColor: color }]} />
            <Text style={s.legendText}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Barn({ item, inner, onPress }: { item: SitePlanItem; inner: ExpandedBarn; onPress: () => void }) {
  const cols = Math.max(1, inner.cols);
  const rows = Math.max(1, inner.rows);
  const cell = Math.min(18, Math.floor((INNER - GAP * (cols - 1)) / cols));
  const h = Math.min(cell, Math.floor((58 - GAP * (rows - 1)) / rows));
  const at = new Map(inner.pens.map((p) => [`${p.row}-${p.col}`, p]));
  const busy = inner.pens.filter((p) => p.kind !== 'empty' && p.kind !== 'maintenance').length;
  const todo = inner.pens.filter(isPenAttention).length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.label}: ${busy} de ${inner.pens.length} jaulas ocupadas${todo ? `, ${todo} por atender` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [s.card, pressed && { backgroundColor: C.surfaceMuted }]}>
      <Text style={s.name} numberOfLines={1}>{item.label.replace(/^Galp[oó]n\s+(?=\D)/i, '')}</Text>
      <View style={s.grid}>
        {Array.from({ length: rows }, (_, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: GAP }}>
            {Array.from({ length: cols }, (_, k) => {
              const p = at.get(`${r + 1}-${k + 1}`);
              const color = !p ? 'transparent' : p.kind === 'empty' ? C.border : ISO_COLOR[p.kind];
              return <View key={k} style={{ width: cell, height: Math.max(3, h), borderRadius: Math.min(4, h / 3), backgroundColor: color }} />;
            })}
          </View>
        ))}
      </View>
      <View style={s.foot}>
        <Text style={s.count}>{busy}<Text style={s.total}>/{inner.pens.length}</Text></Text>
        {todo ? <Text style={s.todo}>{todo} por atender</Text> : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { width: CARD_W, borderRadius: Radius.lg, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, padding: 11, gap: 8 },
  name: { fontFamily: Fonts.bold, fontSize: 12.5, lineHeight: 16, color: C.text },
  grid: { minHeight: 58, justifyContent: 'center', gap: GAP },
  foot: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  count: { fontFamily: Fonts.display, fontSize: 15, lineHeight: 19, color: C.text },
  total: { fontFamily: Fonts.medium, fontSize: 11, color: C.textMuted },
  todo: { fontFamily: Fonts.bold, fontSize: 11, lineHeight: 14, color: C.accent },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 2.5 },
  legendText: { fontFamily: Fonts.sans, fontSize: 11, lineHeight: 14, color: C.textMuted },
});
