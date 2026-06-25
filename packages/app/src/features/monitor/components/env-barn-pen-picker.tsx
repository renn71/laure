import { useMemo, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import { getBarnDetail, listBarns, listEnvironments } from '../lib/api';
import type { BarnDetail, BarnSummary, EnvironmentSummary, EnvironmentType, PenRow } from '../types';

type Step = 'env' | 'barn' | 'pen';

const CELL_W = 60;
const CELL_H = 56;
const GAP = 4;
const LABEL_W = 20;

// ── Pen grid picker (mapa visual de jaulas) ───────────────────────────────────

function PenPickerCell({
  pen,
  isSelected,
  isCurrent,
  colIndex,
  onPress,
}: {
  pen: PenRow;
  isSelected: boolean;
  isCurrent: boolean;
  colIndex: number;
  onPress: () => void;
}) {
  const isSelectable = pen.status === 'empty' && !isCurrent;

  let bg = '#f8fafc';
  let border = '#cbd5e1';
  let codeColor = '#475569';
  let statusColor = '#94a3b8';
  let statusLabel = '';

  if (isCurrent) {
    bg = '#fef3c7';
    border = '#fbbf24';
    codeColor = '#92400e';
    statusColor = '#b45309';
    statusLabel = 'AQUÍ';
  } else if (isSelected) {
    bg = '#0f172a';
    border = '#0f172a';
    codeColor = '#ffffff';
    statusColor = '#94a3b8';
    statusLabel = '✓';
  } else if (pen.status === 'occupied') {
    bg = '#f1f5f9';
    border = '#e2e8f0';
    codeColor = '#94a3b8';
    statusColor = '#cbd5e1';
    statusLabel = 'Ocup.';
  } else if (pen.status === 'maintenance') {
    bg = '#f8fafc';
    border = '#e2e8f0';
    codeColor = '#cbd5e1';
    statusColor = '#e2e8f0';
    statusLabel = 'Mant.';
  }

  return (
    <Pressable
      onPress={isSelectable ? onPress : undefined}
      style={[
        pg.cell,
        {
          backgroundColor: bg,
          borderColor: border,
          opacity: !isSelectable && !isCurrent ? 0.55 : 1,
          marginLeft: colIndex > 0 ? GAP : 0,
        },
      ]}
    >
      <Text style={[pg.cellCode, { color: codeColor }]} numberOfLines={1}>
        {pen.code}
      </Text>
      {statusLabel ? (
        <Text style={[pg.cellStatus, { color: statusColor }]} numberOfLines={1}>
          {statusLabel}
        </Text>
      ) : null}
      <Text style={[pg.cellPos, { color: statusColor }]}>
        F{pen.row}·C{pen.col}
      </Text>
    </Pressable>
  );
}

function PenPickerGrid({
  barn,
  selectedPenId,
  currentPenId,
  onSelectPen,
}: {
  barn: BarnDetail;
  selectedPenId: string | null;
  currentPenId?: string;
  onSelectPen: (penId: string | null) => void;
}) {
  const cols = barn.cols;
  const midRow = Math.ceil(barn.rows / 2);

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

  const totalWidth = LABEL_W + GAP + cols * CELL_W + (cols - 1) * GAP;
  const emptyCount = barn.pens.filter(
    (p) => p.status === 'empty' && p.id !== currentPenId,
  ).length;

  return (
    <View style={pg.container}>
      {/* Leyenda */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
        <View style={pg.legend}>
          <LegendItem bg="#f8fafc" border="#cbd5e1" label="Vacía" />
          <LegendItem bg="#0f172a" border="#0f172a" label="Selec." />
          {currentPenId ? <LegendItem bg="#fef3c7" border="#fbbf24" label="Actual" /> : null}
          <LegendItem bg="#f1f5f9" border="#e2e8f0" label="Ocupada" />
        </View>
      </ScrollView>

      {/* Grilla */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
        <View style={{ width: totalWidth, paddingBottom: Spacing.two }}>
          {/* Encabezados de columna */}
          <View style={[pg.colHeaders, { paddingLeft: LABEL_W + GAP }]}>
            {Array.from({ length: cols }, (_, c) => (
              <View key={c} style={{ width: CELL_W, marginLeft: c > 0 ? GAP : 0 }}>
                <Text style={pg.headerLabel}>C{c + 1}</Text>
              </View>
            ))}
          </View>

          {/* Filas */}
          {grid.map((rowPens, ri) => (
            <View key={ri}>
              <View style={pg.gridRow}>
                <Text style={[pg.headerLabel, { width: LABEL_W, textAlign: 'right', marginRight: GAP, lineHeight: CELL_H }]}>
                  F{ri + 1}
                </Text>
                {rowPens.map((pen, ci) =>
                  pen ? (
                    <PenPickerCell
                      key={pen.id}
                      pen={pen}
                      isSelected={selectedPenId === pen.id}
                      isCurrent={currentPenId === pen.id}
                      colIndex={ci}
                      onPress={() =>
                        onSelectPen(selectedPenId === pen.id ? null : pen.id)
                      }
                    />
                  ) : (
                    <View
                      key={ci}
                      style={[pg.emptySlot, { marginLeft: ci > 0 ? GAP : 0 }]}
                    />
                  ),
                )}
              </View>

              {ri === midRow - 1 && barn.rows > 1 && (
                <View style={pg.aisleRow}>
                  <View style={pg.aisleLine} />
                  <Text style={pg.aisleLabel}>PASILLO</Text>
                  <View style={pg.aisleLine} />
                </View>
              )}
            </View>
          ))}

          <View style={pg.entranceRow}>
            <Text style={pg.entranceLabel}>▲ ENTRADA</Text>
          </View>
        </View>
      </ScrollView>

      <Text style={pg.emptyCount}>
        {emptyCount} jaula{emptyCount !== 1 ? 's' : ''} vacía{emptyCount !== 1 ? 's' : ''} disponible{emptyCount !== 1 ? 's' : ''}
      </Text>
    </View>
  );
}

function LegendItem({ bg, border, label }: { bg: string; border: string; label: string }) {
  return (
    <View style={pg.legendItem}>
      <View style={[pg.legendDot, { backgroundColor: bg, borderColor: border }]} />
      <Text style={pg.legendLabel}>{label}</Text>
    </View>
  );
}

const pg = StyleSheet.create({
  container: { gap: Spacing.two },
  legend: { flexDirection: 'row', gap: Spacing.three, paddingVertical: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  legendDot: { width: 12, height: 12, borderRadius: 3, borderWidth: 1 },
  legendLabel: { fontSize: 11, fontFamily: 'GeistMono_400Regular', color: '#64748b' },
  colHeaders: { flexDirection: 'row', marginBottom: 4 },
  headerLabel: { fontSize: 10, fontFamily: 'GeistMono_500Medium', color: '#94a3b8', textAlign: 'center' },
  gridRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: GAP },
  cell: {
    width: CELL_W,
    height: CELL_H,
    borderRadius: 7,
    borderWidth: 1,
    padding: 5,
    justifyContent: 'space-between',
  },
  cellCode: { fontSize: 10, fontFamily: 'GeistMono_600SemiBold' },
  cellStatus: { fontSize: 10, fontFamily: 'GeistMono_500Medium', textAlign: 'center', flex: 1, textAlignVertical: 'center' },
  cellPos: { fontSize: 9, fontFamily: 'GeistMono_400Regular' },
  emptySlot: {
    width: CELL_W,
    height: CELL_H,
    borderRadius: 7,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#e2e8f0',
  },
  aisleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: GAP,
    paddingLeft: LABEL_W + GAP,
  },
  aisleLine: { flex: 1, height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#cbd5e1' },
  aisleLabel: { fontSize: 9, fontFamily: 'GeistMono_500Medium', color: '#94a3b8', letterSpacing: 2 },
  entranceRow: { alignItems: 'center', paddingTop: Spacing.two },
  entranceLabel: { fontSize: 10, fontFamily: 'GeistMono_500Medium', color: '#94a3b8', letterSpacing: 1.5 },
  emptyCount: { fontSize: 12, fontFamily: 'GeistMono_400Regular', color: '#64748b' },
});

// ── EnvBarnPenPicker ──────────────────────────────────────────────────────────

export function EnvBarnPenPicker({
  farmId,
  token,
  sectionTypes,
  selectedPenId,
  onSelectPen,
  onSelectEnv,
  currentPenId,
  currentPenCode,
  currentPenRow,
  currentPenCol,
  currentBarnId,
  emptyEnvText = 'Sin ambientes disponibles.',
  noPensText = 'Sin jaulas vacías en este galpón.',
}: {
  farmId: string;
  token: string;
  sectionTypes: EnvironmentType[];
  selectedPenId: string | null;
  onSelectPen: (penId: string | null) => void;
  onSelectEnv?: (environmentId: string | null) => void;
  currentPenId?: string;
  currentPenCode?: string;
  currentPenRow?: number;
  currentPenCol?: number;
  currentBarnId?: string;
  emptyEnvText?: string;
  noPensText?: string;
}) {
  const [step, setStep] = useState<Step>('env');
  const [environments, setEnvironments] = useState<EnvironmentSummary[]>([]);
  const [barns, setBarns] = useState<BarnSummary[]>([]);
  const [barnDetail, setBarnDetail] = useState<BarnDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [barnLoading, setBarnLoading] = useState(false);
  const [penLoading, setPenLoading] = useState(false);
  const [selectedEnvId, setSelectedEnvId] = useState<string | null>(null);
  const [selectedBarnId, setSelectedBarnId] = useState<string | null>(null);

  useEffect(() => {
    void listEnvironments(token, farmId)
      .then((envs) => setEnvironments(envs.filter((e) => sectionTypes.includes(e.type))))
      .catch(() => {})
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, farmId]);

  function selectEnv(envId: string) {
    setSelectedEnvId(envId);
    setSelectedBarnId(null);
    setBarnDetail(null);
    onSelectPen(null);
    onSelectEnv?.(envId);
    setStep('barn');
    setBarnLoading(true);
    void listBarns(token, farmId, envId)
      .then(setBarns)
      .catch(() => {})
      .finally(() => setBarnLoading(false));
  }

  function selectBarn(barnId: string) {
    setSelectedBarnId(barnId);
    onSelectPen(null);
    setStep('pen');
    setPenLoading(true);
    void getBarnDetail(token, farmId, barnId)
      .then(setBarnDetail)
      .catch(() => {})
      .finally(() => setPenLoading(false));
  }

  const emptyPens = barnDetail?.pens.filter((p) => p.status === 'empty') ?? [];
  const hasPens = emptyPens.length > 0;
  const currentPenInThisBarn =
    barnDetail && currentPenId
      ? barnDetail.pens.find((p) => p.id === currentPenId) ?? null
      : null;

  return (
    <View style={{ gap: Spacing.two }}>

      {/* Banner: ubicación actual */}
      {currentPenCode && (
        <View style={styles.currentBanner}>
          <Text style={styles.currentBannerLabel}>Ahora en</Text>
          <Text style={styles.currentBannerValue}>
            {currentPenCode}
            {currentPenRow != null && currentPenCol != null
              ? `  ·  F${currentPenRow}·C${currentPenCol}`
              : ''}
          </Text>
        </View>
      )}

      {/* Hint + breadcrumb */}
      <Text style={styles.hint}>
        {step === 'env' && 'Seleccioná el ambiente de destino.'}
        {step === 'barn' && 'Seleccioná el galpón de destino.'}
        {step === 'pen' && 'Tocá una jaula vacía del mapa.'}
      </Text>

      {step !== 'env' && (
        <View style={styles.breadcrumb}>
          <Pressable onPress={() => setStep('env')}>
            <Text style={styles.breadcrumbActive}>
              {environments.find((e) => e.id === selectedEnvId)?.name ?? '—'}
            </Text>
          </Pressable>
          {step === 'pen' && selectedBarnId && (
            <>
              <Text style={styles.breadcrumbSep}>›</Text>
              <Pressable onPress={() => setStep('barn')}>
                <Text style={styles.breadcrumbActive}>
                  {barns.find((b) => b.id === selectedBarnId)?.name ??
                    barns.find((b) => b.id === selectedBarnId)?.code ??
                    '—'}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {/* Paso 1: ambientes */}
      {step === 'env' &&
        (loading ? (
          <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start' }} />
        ) : environments.length === 0 ? (
          <Text style={styles.emptyText}>{emptyEnvText}</Text>
        ) : (
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {environments.map((e) => (
              <Pressable key={e.id} style={styles.item} onPress={() => selectEnv(e.id)}>
                <Text style={styles.itemTitle}>{e.name ?? e.code}</Text>
                <Text style={styles.itemMeta}>{e.code} ›</Text>
              </Pressable>
            ))}
          </ScrollView>
        ))}

      {/* Paso 2: galpones */}
      {step === 'barn' &&
        (barnLoading ? (
          <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start' }} />
        ) : barns.length === 0 ? (
          <Text style={styles.emptyText}>Sin galpones en este ambiente.</Text>
        ) : (
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {barns.map((b) => {
              const isCurrentBarn = currentBarnId === b.id;
              return (
                <Pressable
                  key={b.id}
                  style={[styles.item, isCurrentBarn && styles.itemCurrentBarn]}
                  onPress={() => selectBarn(b.id)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, isCurrentBarn && styles.itemCurrentBarnText]}>
                      {b.name ?? b.code}
                    </Text>
                    {isCurrentBarn && (
                      <Text style={styles.itemCurrentTag}>animal aquí</Text>
                    )}
                  </View>
                  <Text style={[styles.itemMeta, isCurrentBarn && { color: '#b45309' }]}>
                    {b._count.pens} jaulas ›
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ))}

      {/* Paso 3: mapa de jaulas */}
      {step === 'pen' &&
        (penLoading ? (
          <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start' }} />
        ) : !hasPens && !currentPenInThisBarn ? (
          <Text style={styles.emptyText}>{noPensText}</Text>
        ) : barnDetail ? (
          <PenPickerGrid
            barn={barnDetail}
            selectedPenId={selectedPenId}
            currentPenId={currentPenId}
            onSelectPen={onSelectPen}
          />
        ) : null)}

      {/* Mensaje sin jaulas vacías (solo cuando el grid se muestra por la jaula actual) */}
      {step === 'pen' && !penLoading && barnDetail && !hasPens && currentPenInThisBarn && (
        <Text style={styles.emptyText}>{noPensText}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  currentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fbbf24',
    borderRadius: 8,
    paddingHorizontal: Spacing.three,
    paddingVertical: 7,
  },
  currentBannerLabel: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#92400e',
  },
  currentBannerValue: {
    fontSize: 12,
    fontFamily: 'GeistMono_700Bold',
    color: '#92400e',
  },
  hint: { fontSize: 13, fontFamily: 'GeistMono_400Regular', color: '#94a3b8', lineHeight: 20 },
  breadcrumb: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  breadcrumbActive: { fontSize: 12, color: '#2563eb', fontFamily: 'GeistMono_600SemiBold' },
  breadcrumbSep: { fontSize: 12, color: '#94a3b8' },
  emptyText: { fontSize: 13, color: '#94a3b8', fontFamily: 'GeistMono_400Regular', paddingVertical: Spacing.one },
  list: { maxHeight: 160, borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: Spacing.one },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  itemCurrentBarn: { backgroundColor: '#fffbeb' },
  itemCurrentBarnText: { color: '#92400e' },
  itemCurrentTag: {
    fontSize: 10,
    fontFamily: 'GeistMono_400Regular',
    color: '#b45309',
    marginTop: 1,
  },
  itemTitle: { fontSize: 13, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a' },
  itemMeta: { fontSize: 12, fontFamily: 'GeistMono_400Regular', color: '#94a3b8' },
});
