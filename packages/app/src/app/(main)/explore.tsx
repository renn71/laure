import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Icon } from '@/common/components/icon';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/common/constants/theme';
import { ROLE_LABELS, useActiveRole, useActiveRoleNames, useAuth } from '@/features/auth';
import { getOfflineStatus } from '@/features/offline/lib/outbox';

export default function MoreScreen() {
  const { user, signOut } = useAuth();
  const role = useActiveRole();
  const roleNames = useActiveRoleNames();
  const insets = useSafeAreaInsets();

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

  const farmLabel = user?.activeFarm?.name ?? user?.memberships?.[0]?.farmName;

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={[s.content, { paddingTop: insets.top + Spacing.four }]}>
      <View style={s.inner}>
        <View style={s.profileCard}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{(user?.firstName ?? '?').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={s.profileInfo}>
            <Text style={s.profileName}>
              {user ? `${user.firstName} ${user.lastName}` : '—'}
            </Text>
            <Text style={s.profileEmail}>{user?.email}</Text>
          </View>
        </View>

        <View style={s.infoBlock}>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>{roleNames.length > 1 ? 'Roles' : 'Rol'}</Text>
            <Text style={s.infoValue}>{roleNames.length ? roleNames.join(', ') : role ? ROLE_LABELS[role] : '—'}</Text>
          </View>
          <View style={s.infoRow}>
            <Text style={s.infoLabel}>Granja activa</Text>
            <Text style={s.infoValue}>{farmLabel ?? 'Sin granja asignada'}</Text>
          </View>
        </View>

        <Pressable style={s.menuItem} onPress={() => router.push('/help')}>
          <Icon name="help-circle" size={18} color="#475569" />
          <Text style={s.menuItemText}>Ayuda y referencia</Text>
          <Icon name="chevron-right" size={16} color="#94a3b8" />
        </Pressable>

        <Pressable style={s.menuItem} onPress={logout}>
          <Icon name="log-out" size={18} color="#dc2626" />
          <Text style={[s.menuItemText, { color: '#dc2626' }]}>Cerrar sesión</Text>
        </Pressable>

        <Text style={s.version}>Dehesa v{Constants.expoConfig?.version ?? '—'}</Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.four,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: Spacing.four,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: Spacing.four,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 18,
    fontFamily: 'GeistMono_700Bold',
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontSize: 16,
    fontFamily: 'GeistMono_700Bold',
    color: '#0f172a',
  },
  profileEmail: {
    fontSize: 12,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
  },
  infoBlock: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  infoLabel: {
    fontSize: 13,
    fontFamily: 'GeistMono_500Medium',
    color: '#64748b',
  },
  infoValue: {
    fontSize: 13,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#0f172a',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: Spacing.four,
  },
  menuItemText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#0f172a',
  },
  version: {
    textAlign: 'center',
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#94a3b8',
    marginTop: Spacing.two,
  },
});
