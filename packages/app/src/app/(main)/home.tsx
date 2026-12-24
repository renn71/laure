import { setStatusBarStyle } from 'expo-status-bar';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/common/components/icon';
import { C, Fonts, MaxContentWidth, Radius, Spacing, Type } from '@/common/constants/theme';
import { useFarm } from '@/common/hooks/use-farm';
import { useLayout } from '@/common/hooks/use-layout';
import { LogoMark } from '@/components/brand/logo-mark';
import { Card, Section } from '@/components/ui/card';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { canPerform, canSwitchFarm, hasModule, isFeatureOn, useActiveRole } from '@/features/auth';
import { useFarmData } from '@/features/farm3d/use-farm-data';
import { PenMap } from '@/features/home/pen-map';
import { usePendingWeanings, useUnreadAlerts } from '@/features/monitor/lib/queries';
import { ALERT_SEVERITY_ORDER, ALERT_TYPE_LABELS, alertPenLocation } from '@/features/monitor/types';
import { OfflineBanner, useOfflineStatus } from '@/features/offline/components/offline-banner';
import { SyncIndicator } from '@/features/offline/components/sync-indicator';
import { useTaskSummary } from '@/features/tasks/lib/queries';
import { UpdateBanner } from '@/features/updates/update-banner';
import { formatShortDate } from '@/lib/format';

const SEVERITY_COLOR = { HIGH: C.danger, MEDIUM: '#F5A524', LOW: C.borderStrong } as const;

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

type QuickAction = { key: string; label: string; icon: IconName; onPress: () => void; show: boolean };
const go = (href: string) => () => router.push(href as Href);

export default function HomeScreen() {
  const { user, farmName } = useFarm();
  const role = useActiveRole();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const canMonitor = canPerform(role, 'view_monitor');
  const canTasks = canPerform(role, 'view_tasks');
  const tasks = useTaskSummary();
  const alerts = useUnreadAlerts();
  const weanings = usePendingWeanings(canPerform(role, 'create_batch'));
  const farm = useFarmData(canMonitor);
  const { offline, pending, failed } = useOfflineStatus();

  // La hora y la batería van en blanco sobre la cabecera azul; el resto de la app es clara.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, []),
  );

  const pendingWeanings = (weanings.data ?? []).filter((w) => w.remainingCount > 0);
  const urgentAlerts = [...alerts.unread].sort(
    (a, b) => ALERT_SEVERITY_ORDER.indexOf(a.severity) - ALERT_SEVERITY_ORDER.indexOf(b.severity),
  );
  const barns = (farm.model?.plan.items ?? []).flatMap((item) => {
    const inner = farm.model?.interiors.find((e) => e.itemId === item.id);
    return inner && inner.pens.length ? [{ item, inner }] : [];
  });

  const openAlerts = () => router.push({ pathname: '/monitor', params: { openAlerts: '1' } });
  const numbers = [
    canTasks && { key: 'tasks', label: 'tareas hoy', value: tasks.data ? tasks.data.today + tasks.data.overdue : '–', note: tasks.data?.overdue ? `${tasks.data.overdue} vencidas` : null, onPress: go('/tasks') },
    { key: 'alerts', label: 'alertas', value: alerts.total, note: alerts.bySeverity.HIGH ? `${alerts.bySeverity.HIGH} urgentes` : null, onPress: canMonitor ? openAlerts : go('/avisos') },
    canPerform(role, 'create_batch') && { key: 'wean', label: 'destetes sin lote', value: pendingWeanings.length, note: null, onPress: () => router.push({ pathname: '/monitor', params: { openWeanings: '1' } }) },
  ].filter((n) => !!n);

  const actions = ([
    { key: 'obs', label: 'Observación', icon: 'eye', onPress: go('/observe'), show: canPerform(role, 'record_observation') },
    { key: 'visits', label: 'Bioseguridad', icon: 'shield-check', onPress: go('/visitas'), show: (canPerform(role, 'record_visitor') || canPerform(role, 'record_activity')) && hasModule('biosecurity') },
    { key: 'sales', label: 'Ventas', icon: 'shopping-cart', onPress: go('/ventas'), show: canPerform(role, 'view_sales') && hasModule('sales') },
    { key: 'store', label: 'Almacén', icon: 'package', onPress: go('/almacen'), show: canPerform(role, 'view_warehouse') || canPerform(role, 'operate_warehouse') },
    { key: 'dx', label: 'Guía sanitaria', icon: 'stethoscope', onPress: go('/diagnostic'), show: canPerform(role, 'apply_treatment') && isFeatureOn('diagnosis') },
    { key: 'notices', label: 'Avisos', icon: 'bell', onPress: go('/avisos'), show: true },
  ] satisfies QuickAction[]).filter((a) => a.show);

  const refreshing = tasks.isRefetching || alerts.isRefetching;
  const onRefresh = () => {
    void tasks.refetch();
    void alerts.refetch();
    void weanings.refetch();
    void farm.refresh();
  };
  const inner = { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter } as const;

  const actionGrid = actions.length ? (
    <View style={s.actions}>
      {actions.map((a) => (
        <Pressable key={a.key} accessibilityRole="button" onPress={a.onPress} style={({ pressed }) => [s.action, pressed && { backgroundColor: C.surfaceMuted }]}>
          <Icon name={a.icon} size={16} color={C.primary} strokeWidth={2.3} />
          <Text style={s.actionLabel} numberOfLines={1}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  ) : null;

  const alertList = (
    <Section title="Requiere atención" action={alerts.total > 4 ? `Ver las ${alerts.total}` : undefined} onAction={canMonitor ? openAlerts : go('/avisos')}>
      <Card padded={false}>
        {urgentAlerts.length === 0 ? (
          <Text style={s.calm}>Todo en orden por ahora.</Text>
        ) : (
          urgentAlerts.slice(0, layout.splitView ? 8 : 4).map((a, i) => {
            const loc = alertPenLocation(a);
            return (
              <Pressable key={a.id} accessibilityRole="button" onPress={canMonitor ? openAlerts : go('/avisos')} style={({ pressed }) => [s.alert, i > 0 && s.alertLine, pressed && { backgroundColor: C.surfaceMuted }]}>
                <View style={[s.alertBar, { backgroundColor: SEVERITY_COLOR[a.severity] }]} />
                <View style={{ flex: 1 }}>
                  <View style={s.alertHead}>
                    <Text style={s.alertTitle} numberOfLines={1}>{ALERT_TYPE_LABELS[a.type] ?? a.type}{loc ? ` · ${loc.code}` : ''}</Text>
                    <Text style={s.alertDate}>{formatShortDate(a.createdAt)}</Text>
                  </View>
                  <Text style={s.alertText} numberOfLines={2}>{a.message}</Text>
                </View>
              </Pressable>
            );
          })
        )}
      </Card>
    </Section>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: Spacing.five }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" colors={[C.primary]} />}>
        {/* Azul por encima del contenido al tirar para actualizar (iOS) */}
        <View style={{ position: 'absolute', top: -600, left: 0, right: 0, height: 600, backgroundColor: C.primary }} />
        <View style={[s.hero, { paddingTop: insets.top + 10 }]}>
          <View style={inner}>
            <View style={s.top}>
              <LogoMark size={26} onDark />
              <Pressable accessibilityRole="button" disabled={!canSwitchFarm(user)} onPress={go('/select-farm')} style={s.farm} hitSlop={8}>
                <Text style={s.farmName} numberOfLines={1}>{farmName ?? 'Sin granja activa'}</Text>
                {canSwitchFarm(user) ? <Icon name="chevron-down" size={14} color="#fff" /> : null}
              </Pressable>
              {offline || pending || failed.length ? <SyncIndicator /> : null}
            </View>
            <Text style={s.hello} accessibilityRole="header">
              {greeting()}{user?.firstName ? `, ${user.firstName}` : ''}
            </Text>
            <View style={s.numbers}>
              {numbers.map((n, i) => (
                <Pressable key={n.key} accessibilityRole="button" accessibilityLabel={`${n.value} ${n.label}`} onPress={n.onPress} style={({ pressed }) => [s.number, i > 0 && s.numberLine, pressed && { opacity: 0.7 }]}>
                  <Text style={s.numberValue}>{n.value}</Text>
                  <Text style={s.numberLabel} numberOfLines={1}>{n.label}</Text>
                  {n.note ? <Text style={s.numberNote} numberOfLines={1}>{n.note}</Text> : null}
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <View style={[inner, s.body]}>
          {canMonitor ? (
            <Pressable accessibilityRole="search" onPress={() => router.push({ pathname: '/monitor', params: { openSearch: '1' } })} style={s.search}>
              <Icon name="search" size={16} color={C.primary} strokeWidth={2.4} />
              <Text style={s.searchText}>Buscar arete o lote</Text>
            </Pressable>
          ) : null}
          <OfflineBanner />
          <UpdateBanner />

          {barns.length ? (
            <Section title="Tus jaulas ahora" action="Ver en 3D" onAction={() => router.push({ pathname: '/monitor', params: { view: '3d' } })}>
              <PenMap barns={barns} onOpen={(barn) => router.push({ pathname: '/monitor', params: { view: '3d', barn } })} />
            </Section>
          ) : null}

          {layout.splitView ? (
            <View style={{ flexDirection: 'row', gap: Spacing.four, alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>{actionGrid}</View>
              <View style={{ flex: 1 }}>{alertList}</View>
            </View>
          ) : (
            <>
              {actionGrid}
              {alertList}
            </>
          )}
        </View>
      </ScrollView>
      {/* La hora y la batería siempre sobre azul, aunque se deslice */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.primary }} />
    </View>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: C.primary, paddingBottom: 36, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  farm: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  farmName: { fontFamily: Fonts.semibold, fontSize: 13, lineHeight: 17, color: '#fff', flexShrink: 1 },
  hello: { ...Type.display, color: '#fff', marginTop: 10 },
  numbers: { flexDirection: 'row', marginTop: 14 },
  number: { flex: 1, paddingRight: 8 },
  numberLine: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.28)', paddingLeft: 14 },
  numberValue: { fontFamily: Fonts.black, fontSize: 30, lineHeight: 35, letterSpacing: -1, color: '#fff' },
  numberLabel: { fontFamily: Fonts.semibold, fontSize: 11.5, lineHeight: 15, color: '#fff' },
  numberNote: { fontFamily: Fonts.bold, fontSize: 11, lineHeight: 15, color: '#FFD9A0' },
  body: { marginTop: -22, gap: Spacing.four },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 14, borderRadius: Radius.lg, backgroundColor: C.surface, shadowColor: C.shadow, shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  searchText: { fontFamily: Fonts.sans, fontSize: 13.5, lineHeight: 18, color: C.textMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  action: { flexGrow: 1, flexBasis: '48%', height: 42, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, borderRadius: Radius.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  actionLabel: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 16, color: C.text, flexShrink: 1 },
  calm: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: C.textMuted, padding: 14 },
  alert: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingVertical: 9 },
  alertLine: { borderTopWidth: 1, borderTopColor: C.border },
  alertBar: { width: 3, borderRadius: 2 },
  alertHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alertTitle: { flex: 1, fontFamily: Fonts.bold, fontSize: 13, lineHeight: 17, color: C.text },
  alertDate: { fontFamily: Fonts.sans, fontSize: 11, lineHeight: 15, color: C.textMuted },
  alertText: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 16, color: C.textMuted },
});
