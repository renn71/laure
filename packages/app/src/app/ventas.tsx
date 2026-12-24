import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { C, Fonts, Radius, Spacing } from '@/common/constants/theme';
import { Button } from '@/components/ui/button';
import { ListItem, Section } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/feedback';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { canPerform, isFeatureOn, useActiveRole, useAuth } from '@/features/auth';
import { QuickSaleSheet } from '@/features/sales/components/quick-sale-sheet';
import {
  listReceivables,
  listSalesOrders,
  ORDER_STATUS_LABELS,
  type ReceivableRow,
  type SalesOrderRow,
} from '@/features/sales/lib/api';

const OPEN_STATUSES = ['CONFIRMED', 'PARTIALLY_DISPATCHED', 'DISPATCHED'] as const;

const bob = (n: number) => n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const owed = (r: ReceivableRow) => r.amountBob - r.paidAmountBob;
const total = (rows: ReceivableRow[]) => rows.reduce((s, r) => s + owed(r), 0);

/** Día y mes; el año solo cuando no es el actual. */
function shortDate(iso: string) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('es-BO', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

export default function SalesScreen() {
  const { token, user } = useAuth();
  const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId ?? '';

  const [orders, setOrders] = useState<SalesOrderRow[]>([]);
  const [receivables, setReceivables] = useState<ReceivableRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selling, setSelling] = useState(false);
  const role = useActiveRole();
  const canSell = canPerform(role, 'create_sale') && isFeatureOn('quickSale');
  const seeOrders = canPerform(role, 'view_orders');
  const seeReceivables = canPerform(role, 'view_receivables');

  const load = useCallback(async () => {
    if (!token || !farmId) return;
    try {
      const [o, r] = await Promise.all([seeOrders ? listSalesOrders(token, farmId) : [], seeReceivables ? listReceivables(token, farmId) : []]);
      setOrders(o);
      setReceivables(r);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las ventas');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, farmId, seeOrders, seeReceivables]);

  useEffect(() => {
    void load();
  }, [load]);

  const openOrders = useMemo(() => orders.filter((o) => (OPEN_STATUSES as readonly string[]).includes(o.status)), [orders]);
  const overdue = receivables.filter((r) => r.status === 'OVERDUE');
  const upcoming = receivables.filter((r) => r.status !== 'OVERDUE');

  const due = (r: ReceivableRow, i: number) => (
    <ListItem
      key={r.id}
      first={i === 0}
      title={r.saleExecution.customer.name}
      subtitle={`Cuota ${r.installmentNumber}, ${r.status === 'OVERDUE' ? 'venció' : 'vence'} el ${shortDate(r.dueDate)}`}
      right={<Text style={s.amount}>{bob(owed(r))}</Text>}
    />
  );

  return (
    <Screen
      tabs={false}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
      header={<ScreenHeader title="Ventas" back right={canSell ? <Button size="sm" icon="plus" label="Nueva venta" onPress={() => setSelling(true)} /> : undefined} />}>
      <View style={{ gap: Spacing.four }}>
        {error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState />
        ) : (
          <>
            {seeReceivables ? <View style={s.hero}>
              <Text style={s.heroLabel}>Por cobrar</Text>
              <Text style={s.heroValue} numberOfLines={1} adjustsFontSizeToFit>
                {bob(total(receivables))} <Text style={s.heroUnit}>Bs</Text>
              </Text>
              {overdue.length > 0 ? (
                <Text style={s.heroNote}>
                  {upcoming.length ? `${bob(total(overdue))} Bs ya vencidos` : 'Todo ya venció'}, {overdue.length} {overdue.length === 1 ? 'cuota' : 'cuotas'}
                </Text>
              ) : null}
            </View> : null}

            {openOrders.length > 0 ? (
              <Section title="Pedidos abiertos" list>
                {openOrders.map((o, i) => (
                  <ListItem
                    key={o.id}
                    first={i === 0}
                    title={o.customer.name}
                    subtitle={[
                      o.environment.name ?? o.environment.code,
                      `${o.executions.reduce((n, e) => n + e.farmHeadCount, 0)} de ${o.plannedHeadCount} cabezas`,
                      o.plannedDate ? shortDate(o.plannedDate) : null,
                    ].filter(Boolean).join(' · ')}
                    right={<Text style={s.status}>{ORDER_STATUS_LABELS[o.status]}</Text>}
                  />
                ))}
              </Section>
            ) : null}
            {overdue.length > 0 ? <Section title="Cobros vencidos" list>{overdue.map(due)}</Section> : null}
            {upcoming.length > 0 ? <Section title="Próximos cobros" list>{upcoming.map(due)}</Section> : null}
            <Text style={s.note}>Los despachos con guía GMA, la liquidación y los cobros se registran en la web.</Text>
          </>
        )}
      </View>
      {selling && token ? <QuickSaleSheet token={token} farmId={farmId} onClose={() => setSelling(false)} onSaved={() => void load()} /> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: C.primary, borderRadius: Radius.xl, padding: 16, gap: 2 },
  heroLabel: { fontFamily: Fonts.semibold, fontSize: 12.5, lineHeight: 17, color: C.onPrimary },
  heroValue: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -1, color: C.onPrimary },
  heroUnit: { fontFamily: Fonts.display, fontSize: 15, letterSpacing: 0, color: C.onPrimary },
  heroNote: { fontFamily: Fonts.semibold, fontSize: 12.5, lineHeight: 17, color: '#FFD9CF' },
  amount: { fontFamily: Fonts.bold, fontSize: 14, lineHeight: 18, color: C.text },
  status: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 16, color: C.primaryStrong },
  note: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 17, color: C.textMuted },
});
