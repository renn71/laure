import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Pressable } from '@/components/ui/pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Separator } from '@/components/ui/separator';
import { Spacing } from '@/common/constants/theme';
import { cn } from '@/lib/utils';
import { needsFarmSelection, useAuth, type MembershipDto } from '@/features/auth';

export default function SelectFarmScreen() {
  const { user, setActiveFarm, token, isReady } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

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

  if (!user) {
    return (
      <View style={[styles.safe, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Text variant="muted">Cargando perfil…</Text>
      </View>
    );
  }

  if (memberships.length === 0) {
    return (
      <View style={[styles.safe, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Text variant="h2">Sin granjas</Text>
        <Text variant="muted" className="mt-2">
          Esta cuenta no tiene membresías activas. Solicitá acceso desde un administrador o usá la
          web de consola.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.safe, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Text variant="h2">Selecciona la granja</Text>
        <Text variant="muted" className="mt-1">
          Vas a trabajar con los datos de la granja que elijas (rol y permisos según membresía).
        </Text>
      </View>

      {err ? (
        <Text className="text-destructive text-sm mb-3">{err}</Text>
      ) : null}

      <FlatList
        data={memberships}
        keyExtractor={(item) => item.farmId}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <Separator className="my-1" />}
        renderItem={({ item }) => {
          const active = item.farmId === user.activeFarmId;
          const loading = busy === item.farmId;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Granja ${item.farmName}`}
              disabled={busy !== null}
              onPress={() => void pick(item)}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
              <View
                className={cn(
                  'rounded-lg border p-4 gap-2',
                  active ? 'border-primary' : 'border-border'
                )}>
                <Text variant="large">{item.farmName}</Text>
                <Text variant="muted">Rol: {item.role}</Text>
                {active ? (
                  <Text className="text-primary text-sm font-mono-bold">Actual</Text>
                ) : (
                  <Text variant="muted" className="text-sm">
                    {loading ? 'Guardando…' : 'Usar esta granja'}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: Spacing.four,
  },
  header: {
    marginBottom: Spacing.three,
  },
  list: {
    gap: Spacing.two,
    paddingBottom: Spacing.four,
  },
  card: {
    borderRadius: Spacing.two,
  },
  cardPressed: {
    opacity: 0.9,
  },
});
