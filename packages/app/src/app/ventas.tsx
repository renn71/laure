import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { ErrorBanner } from '@/common/components/error-banner';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/common/constants/theme';
import { canPerform, isFeatureOn, useActiveRole, useAuth } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { QuickSaleSheet } from '@/features/sales/components/quick-sale-sheet';
import {
  listReceivables,
  listSalesOrders,
  ORDER_STATUS_LABELS,
  type ReceivableRow,
  type SalesOrderRow,
} from '@/features/sales/lib/api';

const OPEN_STATUSES = ['CONFIRMED', 'PARTIALLY_DISPATCHED', 'DISPATCHED'] as const;

const bob = (n: number) => `${n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs`;
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-BO', { day: '2-digit', month: 'short' });

export default function SalesScreen() {
  const { token, user } = useAuth();
  const insets = useSafeAreaInsets();
  const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId ?? '';

  const [orders, setOrders] = useState<SalesOrderRow[]>([]);
  const [receivables, setReceivables] = useState<ReceivableRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selling, setSelling] = useState(false);
  const canSell = canPerform(useActiveRole(), 'create_sale') && isFeatureOn('quickSale');

  const load = useCallback(async () => {
    if (!token || !farmId) return;
    setError(null);
    try {
      const [o, r] = await Promise.all([listSalesOrders(token, farmId), listReceivables(token, farmId)]);
      setOrders(o);
      setReceivables(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las ventas');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, farmId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openOrders = useMemo(
    () => orders.filter((o) => (OPEN_STATUSES as readonly string[]).includes(o.status)),
    [orders],
  );
  const pending = receivables.reduce((s, r) => s + (r.amountBob - r.paidAmountBob), 0);
  const overdue = receivables.filter((r) => r.status === 'OVERDUE');

  return (
    <View style={[styles.safe, { paddingTop: Spacing.three }]}>
      <View style={[styles.inner, { paddingBottom: insets.bottom }]}>
        <Text variant="muted">
          {canSell
            ? 'Registra una venta en un paso o revisa pedidos y cobros. Los despachos con guía GMA y la liquidación se hacen desde la web.'
            : 'Estado de pedidos y cobros. Los despachos con guía GMA, la liquidación y el registro de cobros se hacen desde la web.'}
        </Text>
        {canSell ? <Button label="Nueva venta" onPress={() => setSelling(true)} style={{ marginTop: Spacing.three }} /> : null}
        {selling && token ? <QuickSaleSheet token={token} farmId={farmId} onClose={() => setSelling(false)} onSaved={() => void load()} /> : null}

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{openOrders.length}</Text>
            <Text style={styles.statLabel}>Pedidos abiertos</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{receivables.length}</Text>
            <Text style={styles.statLabel}>Cuotas por cobrar</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, overdue.length > 0 && styles.alert]}>{overdue.length}</Text>
            <Text style={styles.statLabel}>Vencidas</Text>
          </View>
        </View>
        <Text style={styles.totalLine}>Saldo por cobrar: {bob(pending)}</Text>

        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator accessibilityLabel="Cargando ventas" color="#1D3F94" />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  void load();
                }}
              />
            }>
            <Text style={styles.sectionLabel}>PEDIDOS ABIERTOS</Text>
            {openOrders.length === 0 ? (
              <Text style={styles.emptyText}>No hay pedidos abiertos.</Text>
            ) : (
              openOrders.map((o) => {
                const dispatched = o.executions.reduce((s, e) => s + e.farmHeadCount, 0);
                return (
                  <View key={o.id} style={styles.card}>
                    <View style={styles.cardRow}>
                      <Text style={styles.cardTitle}>{o.customer.name}</Text>
                      <Text style={styles.badge}>{ORDER_STATUS_LABELS[o.status]}</Text>
                    </View>
                    <Text style={styles.cardMeta}>
                      {o.environment.name ?? o.environment.code} · {dispatched}/{o.plannedHeadCount} cabezas
                      {o.plannedDate ? ` · ${shortDate(o.plannedDate)}` : ''}
                    </Text>
                  </View>
                );
              })
            )}

            <Text style={[styles.sectionLabel, { marginTop: Spacing.three }]}>COBROS PENDIENTES</Text>
            {receivables.length === 0 ? (
              <Text style={styles.emptyText}>No hay cobros pendientes.</Text>
            ) : (
              receivables.map((r) => (
                <View key={r.id} style={[styles.card, r.status === 'OVERDUE' && styles.cardAlert]}>
                  <View style={styles.cardRow}>
                    <Text style={styles.cardTitle}>{r.saleExecution.customer.name}</Text>
                    <Text style={styles.cardTitle}>{bob(r.amountBob - r.paidAmountBob)}</Text>
                  </View>
                  <Text style={styles.cardMeta}>
                    Cuota #{r.installmentNumber} · vence {shortDate(r.dueDate)}
                    {r.status === 'OVERDUE' ? ' · VENCIDA' : ''}
                  </Text>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: Spacing.four, paddingBottom: BottomTabInset },
  inner: { flex: 1, maxWidth: MaxContentWidth, alignSelf: 'center', width: '100%' },
  statsRow: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three },
  statCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  statValue: { fontSize: 20, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a' },
  alert: { color: '#dc2626' },
  statLabel: { fontSize: 11, color: '#64748b', textAlign: 'center' },
  totalLine: { marginTop: Spacing.two, fontSize: 13, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a' },
  list: { gap: Spacing.two, paddingTop: Spacing.three, paddingBottom: Spacing.four },
  sectionLabel: { fontSize: 10, fontFamily: 'GeistMono_600SemiBold', color: '#94a3b8', letterSpacing: 1.2 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    padding: Spacing.three,
    gap: 4,
  },
  cardAlert: { borderColor: '#fecaca', backgroundColor: '#fef2f2' },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  cardTitle: { flexShrink: 1, fontSize: 14, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a' },
  cardMeta: { fontSize: 12, color: '#64748b' },
  badge: { fontSize: 11, fontFamily: 'GeistMono_600SemiBold', color: '#2563eb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 13, color: '#64748b' },
});
