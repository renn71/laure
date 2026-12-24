import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { ErrorBanner } from '@/common/components/error-banner';
import { OfflineBanner } from '@/features/offline/components/offline-banner';
import { C, Fonts, SHEET_LAYER, Spacing, Type } from '@/common/constants/theme';
import { canPerform, useActiveRole, useAuth } from '@/features/auth';
import { FarmView3D } from '@/features/farm3d/farm-view';
import { useFarmData, type PenOwner } from '@/features/farm3d/use-farm-data';
import { AlertsSheet } from '@/features/monitor/components/alerts-sheet';
import { BarnSelector } from '@/features/monitor/components/barn-selector';
import { EnvironmentSelector } from '@/features/monitor/components/environment-selector';
import { EnvironmentTypePills } from '@/features/monitor/components/environment-type-pills';
import { FloorPlan } from '@/features/monitor/components/floor-plan';
import { FloorPlanSkeleton } from '@/features/monitor/components/skeletons';
import { MonitorHeader } from '@/features/monitor/components/monitor-header';
import { NewBatchSheet } from '@/features/monitor/components/new-batch-sheet';
import { NewMotherSheet } from '@/features/monitor/components/new-mother-sheet';
import { PendingWeaningsBanner } from '@/features/monitor/components/pending-weaning-list';
import { PenDetailSheet } from '@/features/monitor/components/pen-detail-sheet';
import type { SheetTarget } from '@/features/monitor/components/pen-detail-sheet';
import { PenSearchSheet } from '@/features/monitor/components/pen-search-sheet';
import type { SearchJumpTarget } from '@/features/monitor/components/pen-search-sheet';
import { UnassignedBatches } from '@/features/monitor/components/unassigned-batches-banner';
import {
  getBarnDetail,
  listActiveBatches,
  listAlerts,
  listBarns,
  listEnvironments,
  listMothers,
  listPendingWeanings,
  markAlertRead,
} from '@/features/monitor/lib/api';
import type {
  AlertRow,
  AnimalRow,
  BarnDetail,
  BarnSummary,
  BatchRow,
  EnvironmentSummary,
  EnvironmentType,
  PendingWeaning,
  PenRow,
} from '@/features/monitor/types';
import { alertPenLocation, BATCH_SECTION_TYPES } from '@/features/monitor/types';

function MonitorScreenInner() {
  const { token, user } = useAuth();
  const role = useActiveRole();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId;
  const { openAlerts, openSearch, openWeanings, view, barn } = useLocalSearchParams<{ openAlerts?: string; openSearch?: string; openWeanings?: string; view?: string; barn?: string }>();
  const canCreateMother = canPerform(role, 'create_mother');
  const canCreateBatch = canPerform(role, 'create_batch');

  // Granja 3D (por defecto) o lista por ambiente.
  const [mode, setMode] = useState<'3d' | 'lista'>('3d');
  const [no3d, setNo3d] = useState(false);
  const [barn3d, setBarn3d] = useState<string | null>(null);
  const farm = useFarmData();

  const [selectedType, setSelectedType] = useState<EnvironmentType>('MATERNITY');
  const [pickedEnvId, setSelectedEnvId] = useState<string | null>(null);
  const [pickedBarnId, setSelectedBarnId] = useState<string | null>(null);
  const [sheetTarget, setSheetTarget] = useState<SheetTarget | null>(null);
  const [newBatchTarget, setNewBatchTarget] = useState<{ pen: PenRow; environmentId: string } | null>(null);
  const [alertsVisible, setAlertsVisible] = useState(false);
  const [newMotherVisible, setNewMotherVisible] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<SearchJumpTarget | null>(null);
  const [pendingAlertTarget, setPendingAlertTarget] = useState<{ barnId: string; penId: string } | null>(null);

  const [environments, setEnvironments] = useState<EnvironmentSummary[]>([]);
  const [barns, setBarns] = useState<BarnSummary[]>([]);
  // Sin elegir nada se muestra el primero: menos toques hasta ver las jaulas.
  const filteredEnvs = useMemo(() => environments.filter((e) => e.type === selectedType), [environments, selectedType]);
  const selectedEnvId = pickedEnvId ?? filteredEnvs[0]?.id ?? null;
  const selectedBarnId = pickedBarnId ?? barns[0]?.id ?? null;
  const [barnDetail, setBarnDetail] = useState<BarnDetail | null>(null);
  const [mothers, setMothers] = useState<AnimalRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [pendingWeanings, setPendingWeanings] = useState<PendingWeaning[]>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);

  const [envsLoading, setEnvsLoading] = useState(false);
  const [envsError, setEnvsError] = useState(false);
  const [barnsLoading, setBarnsLoading] = useState(false);
  const [barnsError, setBarnsError] = useState(false);
  const [barnDetailLoading, setBarnDetailLoading] = useState(false);
  const [barnDetailError, setBarnDetailError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadEnvs = useCallback(async () => {
    if (!token || !farmId) return;
    setEnvsLoading(true);
    setAlertsLoading(true);
    setEnvsError(false);
    try {
      const [envs, mths, alts] = await Promise.all([
        listEnvironments(token, farmId),
        listMothers(token, farmId),
        listAlerts(token, farmId),
      ]);
      setEnvironments(envs);
      setMothers(mths);
      setAlerts(alts);
    } catch {
      setEnvsError(true);
    } finally {
      setEnvsLoading(false);
      setAlertsLoading(false);
    }
  }, [token, farmId]);

  useEffect(() => {
    void loadEnvs();
  }, [loadEnvs]);

  const loadBarnsForEnv = useCallback(() => {
    if (!token || !farmId || !selectedEnvId) return;
    setBarnsLoading(true);
    setBarnsError(false);
    void listBarns(token, farmId, selectedEnvId)
      .then(setBarns)
      .catch(() => setBarnsError(true))
      .finally(() => setBarnsLoading(false));

    if (BATCH_SECTION_TYPES.includes(selectedType)) {
      void listActiveBatches(token, farmId, selectedEnvId)
        .then(setBatches)
        .catch(() => {});
    } else {
      setBatches([]);
    }

    if (selectedType === 'NURSERY') {
      void listPendingWeanings(token, farmId)
        .then(setPendingWeanings)
        .catch(() => setPendingWeanings([]));
    } else {
      setPendingWeanings([]);
    }
  }, [token, farmId, selectedEnvId, selectedType]);

  useEffect(() => {
    if (!token || !farmId || !selectedEnvId) {
      setBarns([]);
      setBarnDetail(null);
      setSelectedBarnId(null);
      return;
    }
    loadBarnsForEnv();
  }, [token, farmId, selectedEnvId, selectedType, loadBarnsForEnv]);

  const loadBarnDetailData = useCallback(() => {
    if (!token || !farmId || !selectedBarnId) return;
    setBarnDetailLoading(true);
    setBarnDetailError(false);
    void getBarnDetail(token, farmId, selectedBarnId)
      .then(setBarnDetail)
      .catch(() => setBarnDetailError(true))
      .finally(() => setBarnDetailLoading(false));
  }, [token, farmId, selectedBarnId]);

  useEffect(() => {
    if (!token || !farmId || !selectedBarnId) {
      setBarnDetail(null);
      return;
    }
    loadBarnDetailData();
  }, [token, farmId, selectedBarnId, loadBarnDetailData]);

  useEffect(() => {
    if (!pendingTarget || !barnDetail || barnDetail.id !== pendingTarget.barnId) return;
    const pen = barnDetail.pens.find((p) => p.id === pendingTarget.penId);
    const timer = setTimeout(() => {
      if (pen) {
        setSheetTarget(
          pendingTarget.kind === 'mother'
            ? { type: 'mother', pen, animal: pendingTarget.animal }
            : { type: 'batch', pen, batch: pendingTarget.batch },
        );
      }
      setPendingTarget(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [pendingTarget, barnDetail]);

  const refreshFarm = farm.refresh;
  const refreshMonitorData = useCallback(async () => {
    if (!token || !farmId) return;
    void refreshFarm();
    const tasks: Promise<void>[] = [];

    if (selectedEnvId) {
      if (BATCH_SECTION_TYPES.includes(selectedType)) {
        tasks.push(listActiveBatches(token, farmId, selectedEnvId).then(setBatches).catch(() => {}));
      }
      if (selectedType === 'NURSERY') {
        tasks.push(listPendingWeanings(token, farmId).then(setPendingWeanings).catch(() => {}));
      }
    }
    tasks.push(listMothers(token, farmId).then(setMothers).catch(() => {}));
    if (selectedBarnId) {
      tasks.push(getBarnDetail(token, farmId, selectedBarnId).then(setBarnDetail).catch(() => {}));
    }

    await Promise.all(tasks);
  }, [token, farmId, selectedEnvId, selectedBarnId, selectedType, refreshFarm]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadEnvs();
    await refreshMonitorData();
    setRefreshing(false);
  }, [loadEnvs, refreshMonitorData]);

  const penMotherMap = useMemo(() => {
    const map = new Map<string, AnimalRow>();
    for (const m of mothers) {
      if (m.penId) map.set(m.penId, m);
    }
    return map;
  }, [mothers]);

  const penBatchMap = useMemo(() => {
    const map = new Map<string, BatchRow>();
    for (const b of batches) {
      if (b.penId) map.set(b.penId, b);
    }
    return map;
  }, [batches]);

  const unassignedBatches = useMemo(
    () => batches.filter((b) => !b.penId),
    [batches],
  );

  const unreadCount = useMemo(() => alerts.filter((a) => !a.isRead).length, [alerts]);

  const isBatchSection = BATCH_SECTION_TYPES.includes(selectedType);
  const showMotherData = !isBatchSection; // reproducción y cuarentena también alojan madres
  const showBatchData = isBatchSection;

  // Calculate pen cell width based on screen and barn columns
  const cellWidth = useMemo(() => {
    if (!barnDetail) return 80;
    const horizontalPadding = Spacing.four * 2 + 26;
    const gap = Spacing.two;
    const available = screenWidth - horizontalPadding;
    const computed = (available - gap * (barnDetail.cols - 1)) / barnDetail.cols;
    return Math.max(showBatchData ? 98 : 74, Math.min(computed, 120));
  }, [barnDetail, screenWidth, showBatchData]);

  function handleTypeChange(type: EnvironmentType) {
    setSelectedType(type);
    setSelectedEnvId(null);
    setSelectedBarnId(null);
    setBarnDetail(null);
    setBarns([]);
    setBatches([]);
    setPendingWeanings([]);
  }

  function handleEnvSelect(envId: string) {
    if (selectedEnvId === envId) return;
    setSelectedEnvId(envId);
    setSelectedBarnId(null);
    setBarns([]);
    setBarnDetail(null);
  }

  function handleBarnSelect(barnId: string) {
    setSelectedBarnId(barnId);
  }

  function handleSearchJump(target: SearchJumpTarget) {
    setSearchVisible(false);
    setMode('lista');
    setSelectedType(target.environmentType);
    setSelectedEnvId(target.environmentId);
    setSelectedBarnId(target.barnId);
    setPendingTarget(target);
  }

  const selectedEnv = filteredEnvs.find((e) => e.id === selectedEnvId);
  const selectedBarn = barns.find((b) => b.id === selectedBarnId);

  async function handleMarkAlertRead(alertId: string) {
    if (!token || !farmId) return;
    try {
      await markAlertRead(token, farmId, alertId);
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, isRead: true } : a)));
    } catch {}
  }

  const handlePenPress = useCallback(
    (pen: PenRow) => {
      const mother = penMotherMap.get(pen.id) ?? null;
      const batch = penBatchMap.get(pen.id) ?? null;
      if (showMotherData && mother) {
        setSheetTarget({ type: 'mother', pen, animal: mother });
      } else if (showBatchData && batch) {
        setSheetTarget({ type: 'batch', pen, batch });
      } else if (showBatchData && pen.status === 'empty' && selectedEnvId && canCreateBatch) {
        setNewBatchTarget({ pen, environmentId: selectedEnvId });
      } else {
        setSheetTarget({ type: 'empty', pen });
      }
    },
    [penMotherMap, penBatchMap, showMotherData, showBatchData, selectedEnvId, canCreateBatch],
  );

  /** Jaula tocada en la granja 3D: abre la misma ficha que la lista. */
  function openFrom3d({ pen, barn, envType, mother, batch }: PenOwner) {
    if (mother) setSheetTarget({ type: 'mother', pen, animal: mother });
    else if (batch) setSheetTarget({ type: 'batch', pen, batch });
    else if (pen.status === 'empty' && canCreateBatch && BATCH_SECTION_TYPES.includes(envType)) setNewBatchTarget({ pen, environmentId: barn.environmentId });
    else setSheetTarget({ type: 'empty', pen });
  }

  function handleAlertNavigate(alert: AlertRow) {
    const location = alertPenLocation(alert);
    if (!location) return;
    setAlertsVisible(false);
    setMode('lista');
    setSelectedType(location.barn.environment.type);
    setSelectedEnvId(location.barn.environmentId);
    setSelectedBarnId(location.barnId);
    setPendingAlertTarget({ barnId: location.barnId, penId: location.id });
  }

  useEffect(() => {
    if (openAlerts !== '1') return;
    const timer = setTimeout(() => {
      setAlertsVisible(true);
      router.setParams({ openAlerts: undefined }); // consumido: volver a tocarlo en Inicio lo abre otra vez
    }, 0);
    return () => clearTimeout(timer);
  }, [openAlerts]);

  // Accesos de Inicio: buscar, un galpón en 3D y destetes sin lote.
  useEffect(() => {
    if (openSearch !== '1' && openWeanings !== '1' && view !== '3d') return;
    const timer = setTimeout(() => {
      if (openSearch === '1') setSearchVisible(true);
      else if (openWeanings === '1') {
        setMode('lista');
        handleTypeChange('NURSERY');
      } else {
        setNo3d(false);
        if (barn) setBarn3d(barn);
        setMode('3d');
      }
      router.setParams({ openSearch: undefined, openWeanings: undefined, view: undefined, barn: undefined });
    }, 0);
    return () => clearTimeout(timer);
  }, [openSearch, openWeanings, view, barn]);

  useEffect(() => {
    if (!pendingAlertTarget || !barnDetail || barnDetail.id !== pendingAlertTarget.barnId) return;
    const pen = barnDetail.pens.find((p) => p.id === pendingAlertTarget.penId);
    const timer = setTimeout(() => {
      if (pen) handlePenPress(pen);
      setPendingAlertTarget(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [pendingAlertTarget, barnDetail, handlePenPress]);

  function changeMode(m: '3d' | 'lista') {
    setBarn3d(null);
    if (m === '3d') setNo3d(false); // por si el primer intento falló
    setMode(m);
  }

  const in3d = mode === '3d' && !no3d;
  const actions = (
    <MonitorHeader
      floating={in3d}
      loading={envsLoading}
      unreadCount={unreadCount}
      switchLabel={in3d ? 'Lista' : '3D'}
      onSwitch={() => changeMode(in3d ? 'lista' : '3d')}
      onPressAlerts={() => setAlertsVisible(true)}
      onPressSearch={() => setSearchVisible(true)}
    />
  );

  return (
    <View style={styles.safe}>
      {in3d ? (
        <View style={styles.flex}>
          <FarmView3D
            key={farm.model ? `listo-${barn3d ?? ''}` : 'cargando'}
            data={farm}
            farmId={farmId ?? null}
            initialBarnId={barn3d}
            topInset={insets.top}
            actions={actions}
            onOpenPen={openFrom3d}
            canCreateBatch={canCreateBatch}
            onUnsupported={() => { setNo3d(true); setMode('lista'); }}
          />
          <View style={[styles.offline3d, { top: insets.top + 48 }]} pointerEvents="box-none"><OfflineBanner /></View>
        </View>
      ) : (
      <>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <Text style={styles.title}>Por ambiente</Text>
        {actions}
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} colors={[C.primaryStrong]} />
        }
        showsVerticalScrollIndicator={false}>

        <OfflineBanner />

        <EnvironmentTypePills selectedType={selectedType} onChange={handleTypeChange} />

        {envsError && (
          <View style={styles.section}>
            <ErrorBanner
              message="No se pudieron cargar los ambientes."
              onRetry={() => void loadEnvs()}
            />
          </View>
        )}

        <EnvironmentSelector
          selectedType={selectedType}
          envs={filteredEnvs}
          loading={envsLoading}
          selectedEnvId={selectedEnvId}
          onSelect={handleEnvSelect}
          onAddMother={canCreateMother ? () => setNewMotherVisible(true) : undefined}
        />

        {/* Pending weanings banner — solo en NURSERY */}
        {selectedType === 'NURSERY' && selectedEnvId && pendingWeanings.length > 0 && (
          <View style={styles.section}>
            <PendingWeaningsBanner items={pendingWeanings} />
          </View>
        )}

        {/* Con un solo galpón no hay nada que elegir */}
        {selectedEnvId && (barnsLoading || barns.length !== 1) && (
          <BarnSelector
            envLabel={selectedEnv ? (selectedEnv.name ?? selectedEnv.code) : null}
            barns={barns}
            loading={barnsLoading}
            selectedBarnId={selectedBarnId}
            onSelect={handleBarnSelect}
          />
        )}

        {selectedEnvId && barnsError && (
          <View style={styles.section}>
            <ErrorBanner
              message="No se pudieron cargar los galpones."
              onRetry={loadBarnsForEnv}
            />
          </View>
        )}

        {/* Floor plan */}
        {selectedBarnId && (
          <View style={styles.section}>
            <View style={styles.barnHeader}>
              <Text style={styles.sectionLabel}>
                {selectedBarn ? (selectedBarn.name ?? selectedBarn.code) : 'Planta'}
              </Text>
              {barnDetailLoading && barnDetail ? (
                <ActivityIndicator size="small" color={C.textSubtle} />
              ) : barnDetail ? (
                <Text accessibilityRole="button" suppressHighlighting style={styles.link} onPress={() => { setBarn3d(barnDetail.id); setMode('3d'); }}>Ver en 3D</Text>
              ) : null}
            </View>

            {barnDetailError ? (
              <ErrorBanner
                message="No se pudo cargar el galpón."
                onRetry={loadBarnDetailData}
              />
            ) : barnDetailLoading && !barnDetail ? (
              <FloorPlanSkeleton />
            ) : barnDetail ? (
              <FloorPlan
                barn={barnDetail}
                penMotherMap={penMotherMap}
                penBatchMap={penBatchMap}
                showMotherData={showMotherData}
                showBatchData={showBatchData}
                cellWidth={cellWidth}
                onPenPress={handlePenPress}
              />
            ) : null}
          </View>
        )}

        {/* Unassigned batches */}
        {selectedEnvId && showBatchData && (
          <UnassignedBatches batches={unassignedBatches} />
        )}

      </ScrollView>
      </>
      )}

      <View style={[StyleSheet.absoluteFill, SHEET_LAYER]} pointerEvents="box-none" collapsable={false}>
      {sheetTarget && farmId && token && (
        <PenDetailSheet
          target={sheetTarget}
          farmId={farmId}
          token={token}
          onClose={() => setSheetTarget(null)}
          onDataChanged={() => void refreshMonitorData()}
        />
      )}

      {newBatchTarget && farmId && token && (
        <NewBatchSheet
          pen={newBatchTarget.pen}
          environmentId={newBatchTarget.environmentId}
          farmId={farmId}
          token={token}
          pendingWeanings={selectedType === 'NURSERY' ? pendingWeanings : []}
          onClose={() => setNewBatchTarget(null)}
          onCreated={() => {
            setNewBatchTarget(null);
            void refreshMonitorData();
          }}
        />
      )}

      {alertsVisible && farmId && token && (
        <AlertsSheet
          alerts={alerts}
          loading={alertsLoading}
          onClose={() => setAlertsVisible(false)}
          onMarkRead={(id) => void handleMarkAlertRead(id)}
          onNavigate={handleAlertNavigate}
        />
      )}

      {searchVisible && farmId && token && (
        <PenSearchSheet
          farmId={farmId}
          token={token}
          onClose={() => setSearchVisible(false)}
          onJump={handleSearchJump}
        />
      )}

      {newMotherVisible && farmId && token && (
        <NewMotherSheet
          token={token}
          farmId={farmId}
          onClose={() => setNewMotherVisible(false)}
          onCreated={() => {
            setNewMotherVisible(false);
            void loadEnvs();
          }}
        />
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.surface },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, paddingLeft: Spacing.four, paddingRight: 10, paddingBottom: 4, backgroundColor: C.surface, borderBottomWidth: 1, borderBottomColor: C.border },
  title: { ...Type.heading, color: C.text },
  offline3d: { position: 'absolute', left: 10, right: 10 },
  scroll: { flex: 1, backgroundColor: C.background },
  scrollContent: { paddingHorizontal: Spacing.four, paddingTop: Spacing.one, paddingBottom: Spacing.four },

  section: {
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  sectionLabel: { ...Type.heading, color: C.text },
  link: { ...Type.heading, fontFamily: Fonts.bold, fontSize: 12.5, color: C.primaryStrong, paddingVertical: 8, paddingLeft: 16 },

  barnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});

/** El monitor depende del permiso infrastructure.view (módulo Instalaciones y monitor). */
export default function MonitorScreen() {
  const role = useActiveRole();
  if (!canPerform(role, 'view_monitor')) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four, gap: Spacing.two }}>
        <Text style={{ ...Type.heading, color: C.text }}>Sin acceso al monitor</Text>
        <Text style={{ fontSize: 13, color: C.textMuted, textAlign: 'center' }}>
          Tus roles no incluyen este módulo, o no está activo en tu granja. Pide a un administrador que lo revise.
        </Text>
      </View>
    );
  }
  return <MonitorScreenInner />;
}
