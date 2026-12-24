import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { C, Fonts, MaxReadableWidth, Radius, Spacing, Type } from '@/common/constants/theme';
import { LogoMark } from '@/components/brand/logo-mark';
import { Card, ListItem, Section } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { canPerform, canSwitchFarm, hasModule, isFeatureOn, ROLE_LABELS, useActiveRole, useActiveRoleNames, useAuth } from '@/features/auth';
import { getOfflineStatus } from '@/features/offline/lib/outbox';

const go = (href: string) => () => router.push(href as Href);

export default function MoreScreen() {
  const { user, signOut } = useAuth();
  const role = useActiveRole();
  const roleNames = useActiveRoleNames();

  async function signOutAsync(): Promise<void> {
    await signOut();
    router.replace('/login');
  }

  function logout(): void {
    if (Platform.OS === 'web') {
      void signOutAsync();
      return;
    }
    const pending = getOfflineStatus().pending;
    const msg =
      pending > 0
        ? `Tienes ${pending} registro${pending === 1 ? '' : 's'} sin enviar. Quedan guardados en el teléfono y se enviarán cuando vuelvas a entrar con tu cuenta y haya señal.`
        : '¿Salir de la app?';
    Alert.alert('Cerrar sesión', msg, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: () => void signOutAsync() },
    ]);
  }

  const work = [
    { title: 'Observación', sub: 'Enfermedad, muerte o conducta', href: '/observe', show: canPerform(role, 'record_observation') },
    { title: 'Bioseguridad', sub: 'Visitas, limpieza y plagas', href: '/visitas', show: (canPerform(role, 'record_visitor') || canPerform(role, 'record_activity')) && hasModule('biosecurity') },
    { title: 'Ventas', sub: 'Pedidos y cobros', href: '/ventas', show: canPerform(role, 'view_sales') && hasModule('sales') },
    { title: 'Almacén', sub: 'Existencias y movimientos', href: '/almacen', show: canPerform(role, 'view_warehouse') || canPerform(role, 'operate_warehouse') },
    { title: 'Guía sanitaria', sub: 'Diagnóstico paso a paso', href: '/diagnostic', show: canPerform(role, 'apply_treatment') && isFeatureOn('diagnosis') },
  ].filter((w) => w.show);

  return (
    <Screen maxWidth={MaxReadableWidth}>
      <View style={s.profile}>
        <View style={{ flex: 1 }}>
          <Text style={s.name} accessibilityRole="header">{user ? `${user.firstName} ${user.lastName}` : '—'}</Text>
          <Text style={s.email} numberOfLines={1}>{user?.email}</Text>
          <Text style={s.role}>{roleNames.length ? roleNames.join(', ') : role ? ROLE_LABELS[role] : 'Sin rol'}</Text>
        </View>
        <LogoMark size={44} />
      </View>

      <View style={{ gap: Spacing.four }}>
        {work.length ? (
          <Section title="Registrar y consultar">
            <Card padded={false}>
              {work.map((w, i) => <ListItem key={w.href} first={i === 0} title={w.title} subtitle={w.sub} onPress={go(w.href)} />)}
            </Card>
          </Section>
        ) : null}
        <Section title="Cuenta">
          <Card padded={false}>
            <ListItem title="Granja activa" subtitle={user?.activeFarm?.name ?? user?.memberships?.[0]?.farmName ?? 'Sin granja asignada'} onPress={canSwitchFarm(user) ? go('/select-farm') : undefined} />
            <ListItem first={false} title="Avisos" onPress={go('/avisos')} />
            <ListItem first={false} title="Envíos pendientes" subtitle="Lo que registraste sin señal" onPress={go('/sync')} />
            <ListItem first={false} title="Ayuda y referencia" onPress={go('/help')} />
            <ListItem first={false} title="Cerrar sesión" danger chevron={false} onPress={logout} />
          </Card>
        </Section>
        <Text style={s.version}>Desa {Constants.expoConfig?.version ?? ''}</Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: Spacing.three, marginBottom: Spacing.four, padding: 16, borderRadius: Radius.xl, backgroundColor: C.primary },
  name: { ...Type.title, color: C.onPrimary },
  email: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 17, color: C.onPrimary },
  role: { fontFamily: Fonts.bold, fontSize: 12, lineHeight: 16, color: C.onPrimary, marginTop: 6 },
  version: { textAlign: 'center', fontFamily: Fonts.sans, fontSize: 11, lineHeight: 15, color: C.textMuted },
});
