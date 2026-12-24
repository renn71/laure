import { groupAlerts } from '@greeet/shared/alerts';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/common/components/icon';
import { ChipGroup } from '@/components/ui/chip';
import { Pressable } from '@/components/ui/pressable';
import { EmptyState, LoadingState } from '@/components/ui/feedback';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { Fonts, C, AlertSeverityColors, Radius, Spacing, Type } from '@/common/constants/theme';
import type { AlertRow, AlertType } from '../types';
import { ALERT_TYPE_LABELS, ALERT_TYPES, alertPenLocation } from '../types';

/** Cuántos avisos del mismo tipo se ven antes de "Ver más". */
const COLLAPSED = 2;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-BO', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

export function AlertsSheet({
  alerts,
  loading,
  onClose,
  onMarkRead,
  onNavigate,
}: {
  alerts: AlertRow[];
  loading: boolean;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onNavigate: (alert: AlertRow) => void;
}) {
  const severityColors = AlertSeverityColors.light;

  const [typeFilter, setTypeFilter] = useState<AlertType | 'ALL'>('ALL');
  const filteredAlerts = useMemo(
    () => (typeFilter === 'ALL' ? alerts : alerts.filter((a) => a.type === typeFilter)),
    [alerts, typeFilter],
  );

  const unread = filteredAlerts.filter((a) => !a.isRead);
  const read = filteredAlerts.filter((a) => a.isRead);
  const [expanded, setExpanded] = useState<string[]>([]);

  return (
    <Sheet open onClose={onClose} title="Alertas" subtitle={unread.length > 0 ? `${unread.length} sin leer` : 'Todo leído'} snapPoints={['80%']}>
        {alerts.length > 0 && (
          <ChipGroup<AlertType | 'ALL'>
            scroll
            value={typeFilter}
            onChange={(v) => setTypeFilter(v ?? 'ALL')}
            options={[
              { value: 'ALL', label: 'Todas' },
              ...ALERT_TYPES.filter((t) => alerts.some((a) => a.type === t)).map((t) => ({ value: t, label: ALERT_TYPE_LABELS[t], count: alerts.filter((a) => a.type === t && !a.isRead).length })),
            ]}
          />
        )}

        {loading ? (
          <LoadingState />
        ) : filteredAlerts.length === 0 ? (
          <EmptyState icon="bell" title={alerts.length === 0 ? 'Sin alertas activas' : 'Sin alertas de este tipo'} />
        ) : (
          <>
            {groupAlerts(unread).map(({ type, severity, items }) => {
              // Elegir un tipo arriba muestra todos.
              const open = typeFilter === type || expanded.includes(type);
              return (
              <View key={type}>
                <View style={s.groupHead}>
                  <Text style={[s.sectionLabel, { flex: 1, color: severityColors[severity].text }]}>
                    {ALERT_TYPE_LABELS[type]} · {items.length}
                  </Text>
                  {items.length > 1 ? (
                    <Text accessibilityRole="button" suppressHighlighting onPress={() => items.forEach((a) => onMarkRead(a.id))} style={s.rowRead}>
                      Marcar leídas
                    </Text>
                  ) : null}
                </View>
                <View style={s.group}>{(open ? items : items.slice(0, COLLAPSED)).map((a, i) => (
                  <AlertItem
                    key={a.id}
                    alert={a}
                    colors={severityColors[a.severity]}
                    onMarkRead={onMarkRead}
                    onNavigate={onNavigate}
                    first={i === 0}
                  />
                ))}
                  {!open && items.length > COLLAPSED ? (
                    <Pressable accessibilityRole="button" onPress={() => setExpanded((e) => [...e, type])} style={[s.more, s.rowBorder]}>
                      <Text style={s.moreText}>Ver {items.length - COLLAPSED} más</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
              );
            })}
            {read.length > 0 && (
              <>
                <Text style={s.sectionLabel}>Leídas</Text>
                <View style={s.group}>{read.map((a, i) => (
                  <AlertItem
                    key={a.id}
                    alert={a}
                    colors={severityColors[a.severity]}
                    onMarkRead={onMarkRead}
                    onNavigate={onNavigate}
                    first={i === 0}
                  />
                ))}</View>
              </>
            )}
          </>
        )}

    </Sheet>
  );
}

function AlertItem({
  alert,
  first,
  colors,
  onMarkRead,
  onNavigate,
}: {
  alert: AlertRow;
  first: boolean;
  colors: { bg: string; border: string; text: string };
  onMarkRead: (id: string) => void;
  onNavigate: (alert: AlertRow) => void;
}) {
  const navigable = !!alertPenLocation(alert);

  return (
    <Pressable
      accessibilityRole={navigable ? 'button' : undefined}
      accessibilityHint={navigable ? 'Abre la jaula' : undefined}
      disabled={!navigable}
      onPress={() => onNavigate(alert)}
      style={({ pressed }) => [s.row, !first && s.rowBorder, alert.isRead && { opacity: 0.6 }, pressed && { backgroundColor: C.surfaceMuted }]}>
      <View style={[s.stripe, { backgroundColor: colors.text }]} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={s.rowTitle}>
          {ALERT_TYPE_LABELS[alert.type]}
          {alert.animal ? ` · ${alert.animal.earTag}` : ''}
        </Text>
        <Text style={s.rowText}>{alert.message}</Text>
        <View style={s.rowFoot}>
          <Text style={s.rowDate}>{formatDate(alert.createdAt)}</Text>
          {!alert.isRead ? (
            <Text accessibilityRole="button" suppressHighlighting onPress={() => onMarkRead(alert.id)} style={s.rowRead}>
              Marcar leída
            </Text>
          ) : null}
        </View>
      </View>
      {navigable ? <Icon name="chevron-right" size={16} color={C.textSubtle} /> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({


  sectionLabel: { ...Type.heading, color: C.text, marginBottom: Spacing.two },


  groupHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  more: { alignItems: 'center', paddingVertical: 12, backgroundColor: C.surface },
  moreText: { fontFamily: Fonts.semibold, fontSize: 13, lineHeight: 18, color: C.primaryStrong },
  group: { borderRadius: Radius.lg, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: Spacing.four },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: C.surface },
  rowBorder: { borderTopWidth: 1, borderTopColor: C.border },
  stripe: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  rowTitle: { fontFamily: Fonts.bold, fontSize: 13.5, lineHeight: 18, color: C.text },
  rowText: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 17, color: C.text },
  rowFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowDate: { fontFamily: Fonts.medium, fontSize: 11.5, lineHeight: 16, color: C.textMuted },
  rowRead: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 16, color: C.primaryStrong, paddingVertical: 6, paddingLeft: 12 },
});
