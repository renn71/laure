import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Icon } from '@/common/components/icon';
import { C, Fonts, Radius, Spacing } from '@/common/constants/theme';
import { Banner, LoadingState } from '@/components/ui/feedback';
import { Pressable } from '@/components/ui/pressable';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { needsFarmSelection, ROLE_LABELS, useAuth, type MembershipDto } from '@/features/auth';

export default function SelectFarmScreen() {
  const { user, setActiveFarm, token, isReady } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const memberships = user?.memberships?.filter((m) => m.isActive) ?? [];

  useEffect(() => {
    if (!isReady) return;
    if (!token) {
      router.replace('/login');
      return;
    }
    if (user && !needsFarmSelection(user)) router.replace('/home');
  }, [isReady, token, user]);

  async function pick(m: MembershipDto): Promise<void> {
    setErr(null);
    setBusy(m.farmId);
    try {
      await setActiveFarm(m.farmId);
      router.replace('/home');
    } catch (e) {
      const msg =
        e instanceof Error && typeof e.message === 'string'
          ? e.message
          : 'No se pudo guardar la granja';
      setErr(msg);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen
      tabs={false}
      header={
        <ScreenHeader
          title={memberships.length ? 'Elige tu granja' : 'Sin granjas'}
          subtitle={memberships.length ? 'Verás los datos y permisos que tienes en ella.' : undefined}
        />
      }>
      <View style={{ gap: Spacing.three }}>
        {err ? <Banner tone="danger" message={err} /> : null}
        {!user ? (
          <LoadingState />
        ) : memberships.length === 0 ? (
          <Text style={s.text}>Tu cuenta no está activa en ninguna granja. Pide acceso al administrador.</Text>
        ) : (
          memberships.map((m) => {
            const active = m.farmId === user.activeFarmId;
            return (
              <Pressable
                key={m.farmId}
                accessibilityRole="button"
                accessibilityLabel={`Granja ${m.farmName}`}
                accessibilityState={{ selected: active }}
                disabled={busy !== null}
                onPress={() => void pick(m)}
                style={({ pressed }) => [s.farm, active && s.active, pressed && { opacity: 0.85 }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[s.name, active && { color: C.onPrimary }]}>{m.farmName}</Text>
                  <Text style={[s.text, active && { color: C.onPrimary }]}>
                    {ROLE_LABELS[m.role] ?? m.role}
                    {active ? ', la que usas ahora' : ''}
                  </Text>
                </View>
                {busy === m.farmId ? <ActivityIndicator color={active ? C.onPrimary : C.primaryStrong} /> : <Icon name="chevron-right" size={18} color={active ? C.onPrimary : C.textSubtle} />}
              </Pressable>
            );
          })
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  farm: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: Radius.xl, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  active: { backgroundColor: C.primary, borderColor: C.primaryStrong },
  name: { fontFamily: Fonts.display, fontSize: 16, lineHeight: 21, color: C.text },
  text: { fontFamily: Fonts.medium, fontSize: 12.5, lineHeight: 17, color: C.textMuted },
});
