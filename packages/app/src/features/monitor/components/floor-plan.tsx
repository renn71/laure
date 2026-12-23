import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useStatusColors } from '@/common/hooks/use-status-colors';
import { Fonts, C, Spacing, type StatusColorKey } from '@/common/constants/theme';
import { getMotherCycleLabel, getMotherStyleKey } from '@/features/monitor/lib/cycle-utils';
import type { AnimalRow, BarnDetail, BatchRow, PenRow } from '@/features/monitor/types';
import { PEN_STATUS_LABELS } from '@/features/monitor/types';

const LEGEND: [StatusColorKey, string][] = [
  ['motherAlive', 'Sin ciclo'],
  ['motherGestating', 'Gestando'],
  ['motherLactating', 'Lactando'],
  ['motherWeanReady', 'Destetar'],
  ['motherOther', 'Baja'],
  ['occupied', 'Ocupada'],
  ['empty', 'Vacía'],
  ['maintenance', 'Mantenimiento'],
];

function penStyleKey(pen: PenRow, mother: AnimalRow | null | undefined, batch: BatchRow | null | undefined, showMother: boolean, showBatch: boolean): StatusColorKey {
  if (showMother && mother) return getMotherStyleKey(mother);
  if (showBatch && batch) return 'occupied';
  if (pen.status === 'maintenance') return 'maintenance';
  return pen.status === 'occupied' ? 'occupied' : 'empty';
}

function PenCell({
  pen,
  mother,
  batch,
  showMotherData,
  showBatchData,
  cellWidth,
  onPress,
}: {
  pen: PenRow;
  mother: AnimalRow | null;
  batch: BatchRow | null;
  showMotherData: boolean;
  showBatchData: boolean;
  cellWidth: number;
  onPress: () => void;
}) {
  const colors = useStatusColors();

  const tokens = colors[penStyleKey(pen, mother, batch, showMotherData, showBatchData)];

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.penCell,
        {
          width: cellWidth,
          backgroundColor: tokens.bg,
          borderColor: tokens.border,
        },
      ]}>
      {/* Pen code */}
      <Text style={[styles.penCode, { color: tokens.accent }]} numberOfLines={1}>
        {pen.code}
      </Text>

      {/* Content */}
      <View style={styles.penContent}>
        {showMotherData && mother ? (
          <>
            <Text style={styles.penMainLabel} numberOfLines={1}>
              {mother.earTag}
            </Text>
            {(() => {
              const label = getMotherCycleLabel(mother);
              return label ? (
                <Text style={[styles.penCycleLabel, { color: tokens.accent }]} numberOfLines={1}>
                  {label}
                </Text>
              ) : (
                <View style={[styles.penStatusDot, { backgroundColor: tokens.accent }]} />
              );
            })()}
          </>
        ) : showBatchData && batch ? (
          <>
            <Text style={styles.penMainLabel} numberOfLines={1}>
              {batch.code}
            </Text>
            <Text style={styles.penSubLabel}>{batch.currentQuantity} anim.</Text>
          </>
        ) : (
          <Text style={styles.penEmptyLabel}>
            {PEN_STATUS_LABELS[pen.status]}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function LegendDot({
  color,
  border,
  label,
}: {
  color: string;
  border: string;
  label: string;
}) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color, borderColor: border }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

export function FloorPlan({
  barn,
  penMotherMap,
  penBatchMap,
  showMotherData,
  showBatchData,
  cellWidth,
  onPenPress,
}: {
  barn: BarnDetail;
  penMotherMap: Map<string, AnimalRow>;
  penBatchMap: Map<string, BatchRow>;
  showMotherData: boolean;
  showBatchData: boolean;
  cellWidth: number;
  onPenPress: (pen: PenRow) => void;
}) {
  const cols = barn.cols;
  const midRow = Math.ceil(barn.rows / 2);
  const colors = useStatusColors();

  const grid = useMemo(
    () =>
      Array.from({ length: barn.rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const row = r + 1;
          const col = c + 1;
          return barn.pens.find((p) => p.row === row && p.col === col) ?? null;
        }),
      ),
    [barn, cols],
  );

  const total = barn.pens.filter((p) => p.status !== 'maintenance').length;
  const occupied = barn.pens.filter((p) => p.status === 'occupied').length;
  const withMother = showMotherData ? barn.pens.filter((p) => penMotherMap.has(p.id)).length : null;
  const withBatch = showBatchData ? barn.pens.filter((p) => penBatchMap.has(p.id)).length : null;
  const weanReady = showMotherData
    ? barn.pens.filter((p) => {
        const m = penMotherMap.get(p.id);
        return m != null && getMotherStyleKey(m) === 'motherWeanReady';
      }).length
    : 0;

  const present = new Set(barn.pens.map((p) => penStyleKey(p, penMotherMap.get(p.id), penBatchMap.get(p.id), showMotherData, showBatchData)));

  const gapWidth = Spacing.two;
  const gridWidth = cols * cellWidth + (cols - 1) * gapWidth;

  return (
    <View style={styles.floorplanContainer}>
      {/* Stats row */}
      <View style={styles.statsRow}>
        <Text style={styles.statText}>
          <Text style={styles.statValue}>{occupied}</Text>/{total} ocupadas
        </Text>
        {!!withMother && (
          <Text style={styles.statText}>
            <Text style={[styles.statValue, { color: colors.motherAlive.accent }]}>
              {withMother}
            </Text>{' '}
            madres
          </Text>
        )}
        {weanReady > 0 && (
          <Text style={styles.statText}>
            <Text style={[styles.statValue, { color: colors.motherWeanReady.accent }]}>
              {weanReady}
            </Text>{' '}
            destetar
          </Text>
        )}
        {withBatch !== null && (
          <Text style={styles.statText}>
            <Text style={[styles.statValue, { color: colors.occupied.accent }]}>{withBatch}</Text> lotes
          </Text>
        )}
      </View>

      {/* Legend */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.legendScroll}>
        <View style={styles.legendRow}>
          {LEGEND.filter(([k]) => present.has(k)).map(([k, label]) => (
            <LegendDot key={k} color={colors[k].bg} border={colors[k].border} label={label} />
          ))}
        </View>
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.gridScroll}>
        <View style={{ width: gridWidth, paddingBottom: Spacing.two }}>
          {/* Rows */}
          {grid.map((rowPens, ri) => (
            <View key={ri}>
              <View style={styles.gridRow}>
                {/* Cells */}
                {rowPens.map((pen, ci) =>
                  pen ? (
                    <PenCell
                      key={pen.id}
                      pen={pen}
                      mother={penMotherMap.get(pen.id) ?? null}
                      batch={penBatchMap.get(pen.id) ?? null}
                      showMotherData={showMotherData}
                      showBatchData={showBatchData}
                      cellWidth={cellWidth}
                      onPress={() => onPenPress(pen)}
                    />
                  ) : (
                    <View
                      key={ci}
                      style={[styles.penCellEmpty, { width: cellWidth }]}
                    />
                  ),
                )}
              </View>

              {/* Aisle separator in the middle */}
              {ri === midRow - 1 && barn.rows > 1 && (
                <View style={styles.aisleRow}>
                  <View style={styles.aisleLine} />
                </View>
              )}
            </View>
          ))}

        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  floorplanContainer: {
    gap: Spacing.two,
    padding: 12,
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  statText: {
    fontSize: 12,
    fontFamily: Fonts.sans,
    color: C.textMuted,
  },
  statValue: {
    fontFamily: Fonts.bold,
    color: C.text,
    fontSize: 13,
  },

  // Legend
  legendScroll: { flexGrow: 0 },
  legendRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingVertical: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 1,
  },
  legendText: {
    fontSize: 11,
    fontFamily: Fonts.sans,
    color: C.textMuted,
  },

  // Grid
  gridScroll: { flexGrow: 0 },
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },

  // Pen cell
  penCell: {
    height: 66,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 5,
    justifyContent: 'space-between',
  },
  penCellEmpty: {
    height: 66,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.border,
  },
  penCode: {
    fontSize: 11,
    fontFamily: Fonts.semibold,
  },
  penContent: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  penMainLabel: {
    fontSize: 12.5,
    lineHeight: 16,
    fontFamily: Fonts.bold,
    color: C.text,
  },
  penSubLabel: {
    fontSize: 11,
    fontFamily: Fonts.sans,
    color: C.textMuted,
  },
  penEmptyLabel: {
    fontSize: 11,
    fontFamily: Fonts.sans,
    color: C.textSubtle,
  },
  penStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 2,
  },
  penCycleLabel: {
    fontSize: 11,
    fontFamily: Fonts.semibold,
    letterSpacing: 0,
    marginTop: 1,
  },

  // Aisle
  aisleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  aisleLine: {
    flex: 1,
    height: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.borderStrong,
  },

});
