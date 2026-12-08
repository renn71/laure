import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useColorScheme, View } from 'react-native';

import { Icon } from '@/common/components/icon';
import { Text } from '@/components/ui/text';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { AlertSeverityColors, Spacing } from '@/common/constants/theme';
import type { AlertRow, AlertSeverity, AlertType } from '../types';
import { ALERT_SEVERITY_ORDER, ALERT_TYPE_LABELS, ALERT_TYPES, alertPenLocation } from '../types';

const SEVERITY_LABELS: Record<AlertSeverity, string> = {
  HIGH: 'URGENTE',
  MEDIUM: 'ATENCIÓN',
  LOW: 'INFORMATIVO',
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

  const scheme = useColorScheme();
  const severityColors = AlertSeverityColors[scheme === 'unspecified' ? 'light' : scheme ?? 'light'];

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
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.typePillsScroll}>
            <View style={s.typePillsRow}>
              <Pressable
                onPress={() => setTypeFilter('ALL')}
                style={[s.typePill, typeFilter === 'ALL' && s.typePillSelected]}>
                <Text style={[s.typePillText, typeFilter === 'ALL' && s.typePillTextSelected]}>
                  Todas
                </Text>
              </Pressable>
              {ALERT_TYPES.map((type) => {
                const isSelected = typeFilter === type;
                return (
                  <Pressable
                    key={type}
                    onPress={() => setTypeFilter(type)}
                    style={[s.typePill, isSelected && s.typePillSelected]}>
                    <Text style={[s.typePillText, isSelected && s.typePillTextSelected]}>
                      {ALERT_TYPE_LABELS[type]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        )}

        {loading ? (
          <ActivityIndicator size="large" color="#94a3b8" style={{ marginVertical: Spacing.five }} />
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
                {items.map((a) => (
                  <AlertCard
                    key={a.id}
                    alert={a}
                    colors={severityColors[a.severity]}
                    onMarkRead={onMarkRead}
                    onNavigate={onNavigate}
                  />
                ))}
              </View>
            ))}
            {read.length > 0 && (
              <>
                <Text style={[s.sectionLabel, { marginTop: Spacing.three }]}>LEÍDAS</Text>
                {read.map((a) => (
                  <AlertCard
                    key={a.id}
                    alert={a}
                    colors={severityColors[a.severity]}
                    onMarkRead={onMarkRead}
                    onNavigate={onNavigate}
                  />
                ))}
              </>
            )}
          </>
        )}

        <View style={{ height: Spacing.five }} />
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

function AlertCard({
  alert,
  colors,
  onMarkRead,
  onNavigate,
}: {
  alert: AlertRow;
  colors: { bg: string; border: string; text: string };
  onMarkRead: (id: string) => void;
  onNavigate: (alert: AlertRow) => void;
}) {
  const navigable = !!alertPenLocation(alert);

  return (
    <Pressable
      disabled={!navigable}
      onPress={() => onNavigate(alert)}
      style={[s.card, { backgroundColor: colors.bg, borderColor: colors.border }, alert.isRead && s.cardRead]}>
      <View style={s.cardTop}>
        <View style={[s.severityDot, { backgroundColor: colors.text }]} />
        <Text style={[s.cardType, { color: colors.text }]}>{ALERT_TYPE_LABELS[alert.type]}</Text>
        {alert.animal && (
          <View style={s.animalBadge}>
            <Text style={s.animalBadgeText}>{alert.animal.earTag}</Text>
          </View>
        )}
        {!alert.isRead && (
          <Pressable style={s.readBtn} onPress={() => onMarkRead(alert.id)}>
            <Text style={s.readBtnText}>Marcar leída</Text>
          </Pressable>
        )}
      </View>
      <Text style={[s.cardMessage, alert.isRead && { color: '#94a3b8' }]}>{alert.message}</Text>
      <View style={s.cardBottom}>
        <Text style={s.cardDate}>{formatDate(alert.createdAt)}</Text>
        {navigable && (
          <View style={s.cardNavigateHint}>
            <Text style={s.cardNavigateText}>Ver jaula</Text>
            <Icon name="chevron-right" size={14} color="#64748b" />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  sheetBg: { borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: '#ffffff' },
  handle: { backgroundColor: '#cbd5e1', width: 36 },
  scroll: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },

  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingBottom: Spacing.three },
  title: { fontSize: 26, fontFamily: 'GeistMono_700Bold', color: '#0f172a', letterSpacing: 1 },
  badge: { backgroundColor: '#fff1f2', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: '#fda4af' },
  badgeText: { fontSize: 11, fontFamily: 'GeistMono_600SemiBold', color: '#dc2626' },

  sectionLabel: { fontSize: 10, fontFamily: 'GeistMono_600SemiBold', color: '#94a3b8', letterSpacing: 1.2, marginBottom: Spacing.two },

  typePillsScroll: { marginHorizontal: -Spacing.four, marginBottom: Spacing.two },
  typePillsRow: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.four },
  typePill: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  typePillSelected: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  typePillText: { fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#475569' },
  typePillTextSelected: { color: '#ffffff' },

  emptyContainer: { paddingVertical: Spacing.five, alignItems: 'center' },
  emptyText: { fontSize: 14, fontFamily: 'GeistMono_400Regular', color: '#94a3b8' },

  card: {
    borderRadius: 10,
    borderWidth: 1,
    padding: Spacing.three,
    marginBottom: Spacing.two,
    gap: 6,
  },
  cardRead: { opacity: 0.6 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  severityDot: { width: 8, height: 8, borderRadius: 4 },
  cardType: { fontSize: 12, fontFamily: 'GeistMono_700Bold', flex: 1 },
  animalBadge: { backgroundColor: '#f1f5f9', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  animalBadgeText: { fontSize: 11, fontFamily: 'GeistMono_600SemiBold', color: '#475569' },
  readBtn: { backgroundColor: '#f8fafc', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: '#e2e8f0' },
  readBtnText: { fontSize: 11, fontFamily: 'GeistMono_500Medium', color: '#64748b' },
  cardMessage: { fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#0f172a', lineHeight: 20 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardDate: { fontSize: 11, fontFamily: 'GeistMono_400Regular', color: '#94a3b8' },
  cardNavigateHint: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cardNavigateText: { fontSize: 11, fontFamily: 'GeistMono_500Medium', color: '#64748b' },
});
