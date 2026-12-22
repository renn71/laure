import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Icon, type IconName } from '@/common/components/icon';
import { Fonts, Radius, Spacing, Type } from '@/common/constants/theme';
import { useFarm } from '@/common/hooks/use-farm';
import { useLayout } from '@/common/hooks/use-layout';
import { useSeverityColors } from '@/common/hooks/use-status-colors';
import { useTheme } from '@/common/hooks/use-theme';
import { makeStyles } from '@/common/theme/make-styles';
import { Card, ListItem, Section } from '@/components/ui/card';
import { StatusPill } from '@/components/ui/chip';
import { EmptyState, StatTile } from '@/components/ui/feedback';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toneColors, type Tone } from '@/components/ui/tone';
import { canPerform, hasModule, isFeatureOn, canSwitchFarm, useActiveRole } from '@/features/auth';
import { usePendingWeanings, useUnreadAlerts } from '@/features/monitor/lib/queries';
import { ALERT_SEVERITY_ORDER, ALERT_TYPE_LABELS, alertPenLocation } from '@/features/monitor/types';
import { OfflineBanner } from '@/features/offline/components/offline-banner';
import { UpdateBanner } from '@/features/updates/update-banner';
import { SyncIndicator } from '@/features/offline/components/sync-indicator';
import { useTaskSummary } from '@/features/tasks/lib/queries';
import { formatShortDate } from '@/lib/format';

const SEVERITY_LABEL = { HIGH: 'Urgente', MEDIUM: 'Atención', LOW: 'Info' } as const;
const SEVERITY_TONE: Record<'HIGH' | 'MEDIUM' | 'LOW', Tone> = { HIGH: 'danger', MEDIUM: 'warning', LOW: 'neutral' };

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

const useStyles = makeStyles((c) => ({
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingTop: Spacing.three },
  hello: { ...Type.display, color: c.text },
  farmBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, alignSelf: 'flex-start', minHeight: 32 },
  farm: { fontFamily: Fonts.medium, fontSize: 16, color: c.textMuted },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  action: {
    minHeight: 112,
    borderRadius: Radius.lg,
    padding: 16,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  actionIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontFamily: Fonts.semibold, fontSize: 16, color: c.text, marginTop: 12 },
  actionHint: { fontFamily: Fonts.sans, fontSize: 13, color: c.textMuted, marginTop: 2 },
  columns: { gap: Spacing.four },
  alertRow: { gap: 6 },
  alertMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  alertDate: { fontFamily: Fonts.sans, fontSize: 13, color: c.textSubtle },
}));

type QuickAction = { key: string; label: string; hint: string; icon: IconName; tone: Tone; onPress: () => void; show: boolean };

export default function HomeScreen() {
  const s = useStyles();
  const c = useTheme();
  const sev = useSeverityColors();
  const { user, farmName } = useFarm();
  const role = useActiveRole();
  const layout = useLayout();
  const tasks = useTaskSummary();
  const alerts = useUnreadAlerts();
  const weanings = usePendingWeanings(canPerform(role, 'create_batch'));

  const pendingWeanings = (weanings.data ?? []).filter((w) => w.remainingCount > 0);
  const urgentAlerts = [...alerts.unread].sort(
    (a, b) => ALERT_SEVERITY_ORDER.indexOf(a.severity) - ALERT_SEVERITY_ORDER.indexOf(b.severity),
  );

  const actions = ([
    {
      key: 'scan',
      label: 'Escanear',
      hint: 'QR de jaula o arete',
      icon: 'scan-line',
      tone: 'primary',
      onPress: () => router.push('/scan'),
      show: true,
    },
    {
      key: 'find',
      label: 'Buscar animal',
      hint: 'Por arete, lote o jaula',
      icon: 'search',
      tone: 'info',
      onPress: () => router.push({ pathname: '/monitor', params: { openSearch: '1' } }),
      show: canPerform(role, 'view_monitor'),
    },
    {
      key: 'map',
      label: 'Plano de la granja',
      hint: 'Galpones y jaulas en 3D',
      icon: 'rotate-3d',
      tone: 'accent',
      onPress: () => router.push({ pathname: '/monitor', params: { view: '3d' } }),
      show: canPerform(role, 'view_monitor'),
    },
    {
      key: 'obs',
      label: 'Observación',
      hint: 'Enfermedad, muerte, conducta',
      icon: 'eye',
      tone: 'warning',
      onPress: () => router.push('/observe'),
      show: canPerform(role, 'record_observation'),
    },
    {
      key: 'visits',
      label: 'Bioseguridad',
      hint: 'Visitas, limpieza y plagas',
      icon: 'shield-check',
      tone: 'info',
      onPress: () => router.push('/visitas' as Href),
      show: canPerform(role, 'record_visitor') && hasModule('biosecurity'),
    },
    {
      key: 'notices',
      label: 'Avisos',
      hint: 'Tareas asignadas y alertas',
      icon: 'bell',
      tone: 'warning',
      onPress: () => router.push('/avisos' as Href),
      show: true,
    },
    {
      key: 'tasks',
      label: 'Mis tareas',
      hint: 'Lo que toca hoy',
      icon: 'list-checks',
      tone: 'success',
      onPress: () => router.push('/tasks' as Href),
      show: canPerform(role, 'view_tasks'),
    },
    {
      key: 'sales',
      label: 'Ventas',
      hint: isFeatureOn('quickSale') && canPerform(role, 'create_sale') ? 'Vender y ver cobros' : 'Pedidos y cobros',
      icon: 'shopping-cart',
      tone: 'success',
      onPress: () => router.push('/ventas' as Href),
      show: canPerform(role, 'view_sales') && hasModule('sales'),
    },
    {
      key: 'store',
      label: 'Almacén',
      hint: isFeatureOn('feedBags') ? 'Existencias y bolsas de alimento' : 'Existencias',
      icon: 'warehouse',
      tone: 'neutral',
      onPress: () => router.push('/almacen' as Href),
      show: canPerform(role, 'view_warehouse') || canPerform(role, 'operate_warehouse'),
    },
    {
      key: 'dx',
      label: 'Guía sanitaria',
      hint: 'Diagnóstico paso a paso',
      icon: 'stethoscope',
      tone: 'danger',
      onPress: () => router.push('/diagnostic' as Href),
      show: canPerform(role, 'apply_treatment') && isFeatureOn('diagnosis'),
    },
  ] satisfies QuickAction[]).filter((a) => a.show);

  const actionCols = layout.size === 'expanded' ? 4 : layout.size === 'medium' ? 3 : 2;
  const gap = 12;
  const contentW = Math.min(layout.width, 1100) - layout.gutter * 2;
  const leftW = layout.splitView ? contentW * 0.6 - Spacing.four / 2 : contentW;
  // Se redondea hacia abajo: con anchos fraccionarios la última tarjeta de la fila salta a la siguiente.
  const actionW = Math.floor((leftW - gap * (actionCols - 1)) / actionCols) - 1;

  const refreshing = tasks.isRefetching || alerts.isRefetching;
  const onRefresh = () => {
    void tasks.refetch();
    void alerts.refetch();
    void weanings.refetch();
  };

  const summaryTiles = (
    <View style={s.stats}>
      {canPerform(role, 'view_tasks') ? (
        <StatTile
          label="Tareas para hoy"
          value={tasks.data ? tasks.data.today + tasks.data.overdue : '—'}
          sub={tasks.data?.overdue ? `${tasks.data.overdue} vencida${tasks.data.overdue === 1 ? '' : 's'}` : 'Al día'}
          icon="list-checks"
          tone={tasks.data?.overdue ? 'danger' : 'success'}
          onPress={() => router.push('/tasks' as Href)}
        />
      ) : null}
      <StatTile
        label="Alertas sin leer"
        value={alerts.total}
        sub={alerts.bySeverity.HIGH ? `${alerts.bySeverity.HIGH} urgente${alerts.bySeverity.HIGH === 1 ? '' : 's'}` : 'Nada urgente'}
        icon="bell"
        tone={alerts.bySeverity.HIGH ? 'danger' : alerts.total ? 'warning' : 'neutral'}
        onPress={() => router.push({ pathname: '/monitor', params: { openAlerts: '1' } })}
      />
      {canPerform(role, 'create_batch') ? (
        <StatTile
          label="Destetes sin lote"
          value={pendingWeanings.length}
          sub={pendingWeanings.length ? 'Toca para asignar' : 'Todo asignado'}
          icon="baby"
          tone={pendingWeanings.length ? 'info' : 'neutral'}
          onPress={() => router.push({ pathname: '/monitor', params: { openWeanings: '1' } })}
        />
      ) : null}
    </View>
  );

  const actionGrid = (
    <Section title="Acciones rápidas">
      <View style={[s.actions, { gap }]}>
        {actions.map((a) => {
          const t = toneColors(c, a.tone);
          return (
            <Pressable
              key={a.key}
              accessibilityRole="button"
              accessibilityLabel={`${a.label}. ${a.hint}`}
              onPress={a.onPress}
              style={({ pressed }) => [s.action, { width: actionW }, pressed && { backgroundColor: c.surfaceMuted }]}>
              <View style={[s.actionIcon, { backgroundColor: t.bg }]}>
                <Icon name={a.icon} size={26} color={t.fg} />
              </View>
              <View>
                <Text style={s.actionLabel} numberOfLines={1}>
                  {a.label}
                </Text>
                <Text style={s.actionHint} numberOfLines={2}>
                  {a.hint}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Section>
  );

  const alertList = (
    <Section
      title="Alertas"
      action={alerts.total > 0 ? 'Ver todas' : undefined}
      onAction={() => router.push({ pathname: '/monitor', params: { openAlerts: '1' } })}>
      <Card padded={false}>
        {urgentAlerts.length === 0 ? (
          <EmptyState icon="check-circle" title="Sin alertas pendientes" message="Todo en orden por ahora." />
        ) : (
          urgentAlerts.slice(0, layout.splitView ? 8 : 4).map((a, i) => {
            const loc = alertPenLocation(a);
            return (
              <ListItem
                key={a.id}
                first={i === 0}
                icon={a.severity === 'HIGH' ? 'alert-circle' : a.severity === 'MEDIUM' ? 'alert-triangle' : 'info'}
                tone={SEVERITY_TONE[a.severity]}
                title={ALERT_TYPE_LABELS[a.type] ?? a.type}
                subtitle={[a.message, loc ? `Jaula ${loc.code}` : null].filter(Boolean).join(' · ')}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <StatusPill
                      label={SEVERITY_LABEL[a.severity]}
                      color={{ fg: sev[a.severity].text, bg: sev[a.severity].bg }}
                    />
                    <Text style={s.alertDate}>{formatShortDate(a.createdAt)}</Text>
                  </View>
                }
                onPress={() => router.push({ pathname: '/monitor', params: { openAlerts: '1' } })}
              />
            );
          })
        )}
      </Card>
    </Section>
  );

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={s.hello} accessibilityRole="header">
            {greeting()}
            {user?.firstName ? `, ${user.firstName}` : ''}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={!canSwitchFarm(user)}
            onPress={() => router.push('/select-farm')}
            style={s.farmBtn}>
            <Icon name="map-pin" size={16} color={c.textMuted} />
            <Text style={s.farm} numberOfLines={1}>
              {farmName ?? 'Sin granja activa'}
            </Text>
            {canSwitchFarm(user) ? <Icon name="chevron-down" size={16} color={c.textMuted} /> : null}
          </Pressable>
        </View>
        <SyncIndicator />
      </View>

      <View style={{ gap: Spacing.four, marginTop: Spacing.four }}>
        <OfflineBanner />
        <UpdateBanner />
        {summaryTiles}
        {layout.splitView ? (
          <View style={[s.columns, { flexDirection: 'row', alignItems: 'flex-start' }]}>
            <View style={{ width: leftW }}>{actionGrid}</View>
            <View style={{ flex: 1 }}>{alertList}</View>
          </View>
        ) : (
          <View style={s.columns}>
            {actionGrid}
            {alertList}
          </View>
        )}
      </View>
    </Screen>
  );
}

