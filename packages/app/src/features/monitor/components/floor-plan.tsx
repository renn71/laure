import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useStatusColors } from '@/common/hooks/use-status-colors';
import { Spacing, type StatusColorKey } from '@/common/constants/theme';
import { Barn3D } from '@/features/monitor/components/barn-3d';
import { getMotherCycleLabel, getMotherStyleKey } from '@/features/monitor/lib/cycle-utils';
import type { IsoPenInput } from '@/features/monitor/lib/iso';
import type { AnimalRow, BarnDetail, BatchRow, PenRow } from '@/features/monitor/types';
import { PEN_STATUS_LABELS } from '@/features/monitor/types';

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

  let styleKey: StatusColorKey;
  if (showMotherData && mother) {
    styleKey = getMotherStyleKey(mother);
  } else if (showBatchData && batch) {
    styleKey = 'occupied';
  } else if (pen.status === 'maintenance') {
    styleKey = 'maintenance';
  } else if (pen.status === 'occupied') {
    styleKey = 'occupied';
  } else {
    styleKey = 'empty';
  }
  const tokens = colors[styleKey];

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

      {/* Position */}
      <Text style={styles.penPos}>
        F{pen.row}·C{pen.col}
      </Text>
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
  const [view, setView] = useState<'plano' | '3d'>('plano');

  const isoPens = useMemo<IsoPenInput[]>(
    () =>
      barn.pens.map((pen) => {
        const base = { id: pen.id, row: pen.row, col: pen.col, code: pen.code };
        const mother = showMotherData ? (penMotherMap.get(pen.id) ?? null) : null;
        const batch = showBatchData ? (penBatchMap.get(pen.id) ?? null) : null;
        if (mother) {
          return { ...base, kind: getMotherStyleKey(mother), label: mother.earTag, sub: getMotherCycleLabel(mother) ?? pen.code, action: 'Abrir ficha' };
        }
        if (batch) {
          return { ...base, kind: 'occupied', label: batch.code, sub: batch.currentQuantity + ' anim.', action: 'Abrir lote' };
        }
        const kind = pen.status === 'maintenance' ? 'maintenance' : pen.status === 'occupied' ? 'occupied' : 'empty';
        return { ...base, kind, label: pen.code, sub: null, action: kind === 'empty' && showBatchData ? 'Crear lote aquí' : 'Ver jaula' };
      }),
    [barn.pens, penMotherMap, penBatchMap, showMotherData, showBatchData],
  );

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

  const rowLabelWidth = 24;
  const gapWidth = Spacing.two;
  const gridWidth = rowLabelWidth + gapWidth + cols * cellWidth + (cols - 1) * gapWidth;

  return (
    <View style={styles.floorplanContainer}>
      {/* Stats row */}
      <View style={styles.statsRow}>
        <Text style={styles.statText}>
          <Text style={styles.statValue}>{occupied}</Text>/{total} ocupadas
        </Text>
        {withMother !== null && (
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
          {showMotherData && (
            <>
              <LegendDot color={colors.motherAlive.bg}     border={colors.motherAlive.border}     label="S/ciclo" />
              <LegendDot color={colors.motherGestating.bg} border={colors.motherGestating.border} label="Gestando" />
              <LegendDot color={colors.motherLactating.bg} border={colors.motherLactating.border} label="Lactando" />
              <LegendDot color={colors.motherWeanReady.bg} border={colors.motherWeanReady.border} label="Destetar" />
              <LegendDot color={colors.motherOther.bg}     border={colors.motherOther.border}     label="Baja" />
            </>
          )}
          {showBatchData && (
            <LegendDot color={colors.occupied.bg} border={colors.occupied.border} label="Con lote" />
          )}
          <LegendDot color={colors.empty.bg} border={colors.empty.border} label="Vacía" />
          <LegendDot color={colors.maintenance.bg} border={colors.maintenance.border} label="Mant." />
        </View>
      </ScrollView>

      {/* Selector de vista */}
      <View style={styles.viewToggle}>
        {([['plano', 'Plano'], ['3d', 'Vista 3D']] as const).map(([v, label]) => (
          <Pressable key={v} onPress={() => setView(v)} style={[styles.viewBtn, view === v && styles.viewBtnActive]}>
            <Text style={[styles.viewBtnText, view === v && styles.viewBtnTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {view === '3d' ? (
        <Barn3D
          rows={barn.rows}
          cols={barn.cols}
          pens={isoPens}
          onPenPress={(id) => {
            const pen = barn.pens.find((p) => p.id === id);
            if (pen) onPenPress(pen);
          }}
        />
      ) : (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.gridScroll}>
        <View style={{ width: gridWidth, paddingBottom: Spacing.two }}>
          {/* Column headers */}
          <View style={[styles.colHeaderRow, { paddingLeft: rowLabelWidth + gapWidth }]}>
            {Array.from({ length: cols }, (_, c) => (
              <View key={c} style={{ width: cellWidth, marginLeft: c > 0 ? gapWidth : 0 }}>
                <Text style={styles.headerLabel}>C{c + 1}</Text>
              </View>
            ))}
          </View>

          {/* Rows */}
          {grid.map((rowPens, ri) => (
            <View key={ri}>
              <View style={styles.gridRow}>
                {/* Row label */}
                <Text style={[styles.headerLabel, { width: rowLabelWidth, textAlign: 'right', marginRight: gapWidth }]}>
                  F{ri + 1}
                </Text>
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
                      style={[styles.penCellEmpty, { width: cellWidth, marginLeft: ci > 0 ? gapWidth : 0 }]}
                    />
                  ),
                )}
              </View>

              {/* Aisle separator in the middle */}
              {ri === midRow - 1 && barn.rows > 1 && (
                <View style={styles.aisleRow}>
                  <View style={styles.aisleLine} />
                  <Text style={styles.aisleLabel}>PASILLO</Text>
                  <View style={styles.aisleLine} />
                </View>
              )}
            </View>
          ))}

          {/* Entrance */}
          <View style={styles.entranceRow}>
            <Text style={styles.entranceLabel}>▲ ENTRADA</Text>
          </View>
        </View>
      </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  floorplanContainer: {
    gap: Spacing.two,
    marginHorizontal: -Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    backgroundColor: '#f8fafc',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  statText: {
    fontSize: 12,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
  },
  statValue: {
    fontFamily: 'GeistMono_700Bold',
    color: '#0f172a',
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
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
  },

  // Selector de vista
  viewToggle: { flexDirection: 'row', alignSelf: 'flex-start', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 2, backgroundColor: '#fff' },
  viewBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6 },
  viewBtnActive: { backgroundColor: '#0f172a' },
  viewBtnText: { fontSize: 12, fontFamily: 'GeistMono_500Medium', color: '#64748b' },
  viewBtnTextActive: { color: '#fff' },

  // Grid
  gridScroll: { flexGrow: 0 },
  colHeaderRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  headerLabel: {
    fontSize: 10,
    fontFamily: 'GeistMono_500Medium',
    color: '#94a3b8',
    textAlign: 'center',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.two,
  },

  // Pen cell
  penCell: {
    height: 80,
    marginLeft: Spacing.two,
    borderRadius: 8,
    borderWidth: 1,
    padding: 6,
    justifyContent: 'space-between',
  },
  penCellEmpty: {
    height: 80,
    marginLeft: Spacing.two,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#e2e8f0',
  },
  penCode: {
    fontSize: 10,
    fontFamily: 'GeistMono_600SemiBold',
  },
  penContent: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  penMainLabel: {
    fontSize: 12,
    fontFamily: 'GeistMono_700Bold',
    color: '#0f172a',
  },
  penSubLabel: {
    fontSize: 10,
    fontFamily: 'GeistMono_400Regular',
    color: '#475569',
  },
  penEmptyLabel: {
    fontSize: 10,
    fontFamily: 'GeistMono_400Regular',
    color: '#94a3b8',
  },
  penStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 2,
  },
  penCycleLabel: {
    fontSize: 9,
    fontFamily: 'GeistMono_600SemiBold',
    letterSpacing: 0.2,
    marginTop: 1,
  },
  penPos: {
    fontSize: 9,
    fontFamily: 'GeistMono_400Regular',
    color: '#94a3b8',
  },

  // Aisle
  aisleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.two,
    paddingLeft: 24 + Spacing.two,
  },
  aisleLine: {
    flex: 1,
    height: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
  },
  aisleLabel: {
    fontSize: 9,
    fontFamily: 'GeistMono_500Medium',
    color: '#94a3b8',
    letterSpacing: 2,
  },

  // Entrance
  entranceRow: {
    alignItems: 'center',
    paddingTop: Spacing.two,
  },
  entranceLabel: {
    fontSize: 10,
    fontFamily: 'GeistMono_500Medium',
    color: '#94a3b8',
    letterSpacing: 1.5,
  },
});
