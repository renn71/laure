import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Icon } from '@/common/components/icon';
import { ChipGroup } from '@/components/ui/chip';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { Fonts, C, AlertSeverityColors, Spacing } from '@/common/constants/theme';
import type { AlertRow, AlertSeverity, AlertType } from '../types';
import { ALERT_SEVERITY_ORDER, ALERT_TYPE_LABELS, ALERT_TYPES, alertPenLocation } from '../types';

const SEVERITY_LABELS: Record<AlertSeverity, string> = {
  HIGH: 'Urgente',
  MEDIUM: 'Atención',
  LOW: 'Informativo',
};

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
  const ref = useRef<BottomSheet>(null);
  useBackToClose(onClose);
  const snapPoints = useMemo(() => ['80%'], []);

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        pressBehavior="close"
      />
    ),
    [],
  );

  const severityColors = AlertSeverityColors.light;

  const [typeFilter, setTypeFilter] = useState<AlertType | 'ALL'>('ALL');
  const filteredAlerts = useMemo(
    () => (typeFilter === 'ALL' ? alerts : alerts.filter((a) => a.type === typeFilter)),
    [alerts, typeFilter],
  );

  const unread = filteredAlerts.filter((a) => !a.isRead);
  const read = filteredAlerts.filter((a) => a.isRead);
  const unreadBySeverity = useMemo(
    () =>
      ALERT_SEVERITY_ORDER.map((severity) => ({
        severity,
        items: unread.filter((a) => a.severity === severity),
      })).filter((g) => g.items.length > 0),
    [unread],
  );

  return (
    <BottomSheet
      ref={ref}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      onClose={onClose}
      backdropComponent={backdrop}
      handleIndicatorStyle={s.handle}
      backgroundStyle={s.sheetBg}>
      <BottomSheetScrollView contentContainerStyle={s.scroll}>

        <View style={s.header}>
          <Text style={s.title}>Alertas</Text>
          {unread.length > 0 && (
            <View style={s.badge}>
              <Text style={s.badgeText}>{unread.length} sin leer</Text>
            </View>
          )}
        </View>

        {alerts.length > 0 && (
          <ChipGroup<AlertType | 'ALL'>
            scroll
            value={typeFilter}
            onChange={(v) => setTypeFilter(v ?? 'ALL')}
            options={[
              { value: 'ALL', label: 'Todas' },
              ...ALERT_TYPES.filter((t) => alerts.some((a) => a.type === t)).map((t) => ({ value: t, label: ALERT_TYPE_LABELS[t], count: alerts.filter((a) => a.type === t && !a.isRead).length })),
            ]}
            style={{ marginBottom: Spacing.three }}
          />
        )}

        {loading ? (
          <ActivityIndicator size="large" color={C.textSubtle} style={{ marginVertical: Spacing.five }} />
        ) : filteredAlerts.length === 0 ? (
          <View style={s.emptyContainer}>
            <Text style={s.emptyText}>
              {alerts.length === 0 ? 'Sin alertas activas.' : 'Sin alertas de este tipo.'}
            </Text>
          </View>
        ) : (
          <>
            {unreadBySeverity.map(({ severity, items }) => (
              <View key={severity}>
                <Text style={[s.sectionLabel, { color: severityColors[severity].text }]}>
                  {SEVERITY_LABELS[severity]} · {items.length}
                </Text>
                <View style={s.group}>{items.map((a, i) => (
                  <AlertItem
                    key={a.id}
                    alert={a}
                    colors={severityColors[a.severity]}
                    onMarkRead={onMarkRead}
                    onNavigate={onNavigate}
                    first={i === 0}
                  />
                ))}</View>
              </View>
            ))}
            {read.length > 0 && (
              <>
                <Text style={[s.sectionLabel, { marginTop: Spacing.three }]}>Leídas</Text>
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

        <View style={{ height: Spacing.five }} />
      </BottomSheetScrollView>
    </BottomSheet>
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
  sheetBg: { borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: C.surface },
  handle: { backgroundColor: C.borderStrong, width: 36 },
  scroll: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },

  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingBottom: Spacing.three },
  title: { fontSize: 20, fontFamily: Fonts.black, color: C.text, letterSpacing: 0 },
  badge: { backgroundColor: C.dangerSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontFamily: Fonts.semibold, color: C.danger },

  sectionLabel: { fontFamily: Fonts.bold, fontSize: 14, lineHeight: 18, color: C.text, marginBottom: Spacing.two },

  emptyContainer: { paddingVertical: Spacing.five, alignItems: 'center' },
  emptyText: { fontSize: 14, fontFamily: Fonts.sans, color: C.textSubtle },

  group: { borderRadius: 14, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: Spacing.four },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: C.surface },
  rowBorder: { borderTopWidth: 1, borderTopColor: C.border },
  stripe: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  rowTitle: { fontFamily: Fonts.bold, fontSize: 13.5, lineHeight: 18, color: C.text },
  rowText: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 17, color: C.text },
  rowFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowDate: { fontFamily: Fonts.medium, fontSize: 11.5, lineHeight: 16, color: C.textMuted },
  rowRead: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 16, color: C.primary, paddingVertical: 6, paddingLeft: 12 },
});
