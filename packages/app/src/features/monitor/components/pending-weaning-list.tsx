import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import {
  daysSince,
  fmtKg,
  lactationDays,
  pendingWeaningQtyLabel,
  pendingWeaningTotalRemaining,
} from '../lib/pending-weaning';
import type { PendingWeaning } from '../types';

function compactSummary(items: PendingWeaning[]): string {
  return items.map((w) => `${w.mother.earTag} · ${w.remainingCount}`).join('  ·  ');
}

function DetailRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={s.detailRow}>
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={[s.detailValue, highlight && s.detailValueHighlight]}>{value}</Text>
    </View>
  );
}

function PendingWeaningItemDetail({ item }: { item: PendingWeaning }) {
  const weaningDays = item.weaningDate ? daysSince(item.weaningDate) : null;
  const lactDays = lactationDays(item.actualFarrowDate, item.weaningDate);
  const weaningWhen =
    weaningDays === null ? '—' : weaningDays === 0 ? 'hoy' : `hace ${weaningDays}d`;

  return (
    <View style={s.itemDetail}>
      <Text style={s.itemSummary}>{pendingWeaningQtyLabel(item)}</Text>
      <View style={s.detailGrid}>
        <DetailRow label="Sin lote" value={String(item.remainingCount)} highlight />
        <DetailRow
          label="Destetados"
          value={item.weanedCount != null ? String(item.weanedCount) : '—'}
        />
        {item.assignedCount > 0 ? (
          <DetailRow label="En otros lotes" value={String(item.assignedCount)} />
        ) : null}
        <DetailRow label="Destete" value={weaningWhen} />
        {lactDays != null ? <DetailRow label="Lactancia" value={`${lactDays}d`} /> : null}
      </View>
      <View style={s.weightsRow}>
        <Text style={s.weightRef}>Nacimiento: {fmtKg(item.avgBirthWeightKg)}</Text>
        <Text style={s.weightKey}>Destete: {fmtKg(item.avgWeaningWeightKg)}</Text>
      </View>
      {item.notes ? (
        <Text style={s.notes} numberOfLines={3}>
          {item.notes}
        </Text>
      ) : null}
    </View>
  );
}

export function PendingWeaningList({ items }: { items: PendingWeaning[] }) {
  return (
    <View>
      {items.map((w, i) => (
        <View key={w.id} style={[s.row, i === items.length - 1 && s.rowLast]}>
          <View style={s.titleRow}>
            <Text style={s.earTag}>{w.mother.earTag}</Text>
            <Text style={s.cycle}>Ciclo #{w.cycleNumber}</Text>
            <Text style={s.rowBadge}>{w.remainingCount} sin lote</Text>
          </View>
          <PendingWeaningItemDetail item={w} />
        </View>
      ))}
    </View>
  );
}

export function PendingWeaningsBanner({ items }: { items: PendingWeaning[] }) {
  const [expanded, setExpanded] = useState(false);
  if (items.length === 0) return null;

  const total = pendingWeaningTotalRemaining(items);
  const camadasLabel = items.length === 1 ? '1 camada' : `${items.length} camadas`;

  return (
    <View style={s.banner}>
      <Pressable
        style={s.bannerHeader}
        onPress={() => setExpanded((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}>
        <View style={s.bannerHeaderMain}>
          <View style={s.bannerTitleRow}>
            <View style={s.dot} />
            <Text style={s.bannerTitle}>{total} lechones sin lote</Text>
          </View>
          <Text style={s.bannerSubtitle} numberOfLines={1}>
            {camadasLabel} · {compactSummary(items)}
          </Text>
        </View>
        <Text style={s.bannerChevron}>{expanded ? '−' : '+'}</Text>
      </Pressable>

      {expanded && (
        <View style={s.bannerBody}>
          <PendingWeaningList items={items} />
          <Text style={s.hint}>
            Tapeá una jaula vacía para clasificar y crear el lote.
          </Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  banner: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#86efac',
    backgroundColor: '#f0fdf4',
    overflow: 'hidden',
  },
  bannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
  },
  bannerHeaderMain: { flex: 1, gap: 3 },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16a34a',
  },
  bannerTitle: {
    fontSize: 13,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#15803d',
  },
  bannerSubtitle: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
    paddingLeft: 8 + Spacing.one + 2,
  },
  bannerChevron: {
    fontSize: 18,
    fontFamily: 'GeistMono_400Regular',
    color: '#16a34a',
    lineHeight: 20,
  },
  bannerBody: {
    borderTopWidth: 1,
    borderTopColor: '#bbf7d0',
    backgroundColor: '#ffffff',
  },
  hint: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#15803d',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    backgroundColor: '#ecfdf5',
    borderTopWidth: 1,
    borderTopColor: '#bbf7d0',
  },

  row: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
    borderBottomColor: '#dcfce7',
    gap: 4,
  },
  rowLast: { borderBottomWidth: 0 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  earTag: {
    fontSize: 13,
    fontFamily: 'GeistMono_700Bold',
    color: '#166534',
  },
  cycle: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#4ade80',
  },
  rowBadge: {
    fontSize: 11,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#15803d',
    marginLeft: 'auto',
  },
  itemDetail: {
    marginTop: 4,
    paddingTop: Spacing.two,
    borderTopWidth: 1,
    borderTopColor: '#ecfdf5',
    gap: 6,
  },
  itemSummary: {
    fontSize: 12,
    fontFamily: 'GeistMono_500Medium',
    color: '#15803d',
  },
  detailGrid: { gap: 4 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  detailLabel: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
  },
  detailValue: {
    fontSize: 12,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#0f172a',
  },
  detailValueHighlight: { color: '#15803d' },
  weightsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  weightRef: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
  },
  weightKey: {
    fontSize: 12,
    fontFamily: 'GeistMono_700Bold',
    color: '#15803d',
  },
  notes: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
    fontStyle: 'italic',
  },
});
