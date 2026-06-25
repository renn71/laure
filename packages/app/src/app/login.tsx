import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/features/auth';
import { needsFarmSelection } from '@/features/auth';

export default function LoginScreen() {
  const { signIn, isReady, token, user, sessionExpired } = useAuth();
  const nav = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isReady) return;
    if (!token) return;
    if (needsFarmSelection(user)) nav.replace('/select-farm');
    else nav.replace('/home');
  }, [isReady, token, user, nav]);

  async function handleSubmit(): Promise<void> {
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      nav.replace('/');
    } catch (e) {
      const msg =
        e instanceof Error && typeof e.message === 'string'
          ? e.message
          : 'Error al iniciar sesión';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[styles.safe, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <View style={styles.section}>
          <Text variant="h1" className="text-left text-4xl">
            Greeet campo
          </Text>
          <Text variant="muted" className="mt-2 leading-5">
            Ingresá con la misma cuenta que en la consola web. La autenticación la resuelve el
            servidor API.
          </Text>
        </View>

        {sessionExpired && (
          <View style={styles.expiredBanner}>
            <Text style={styles.expiredText}>Tu sesión expiró. Volvé a iniciar sesión.</Text>
          </View>
        )}

        <View style={styles.fields}>
          <Text variant="small">Correo</Text>
          <Input
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            editable={!loading}
            onChangeText={setEmail}
            placeholder="email@ejemplo.com"
            value={email}
            className="font-mono"
          />

          <Text variant="small">Contraseña</Text>
          <Input
            autoComplete="password"
            editable={!loading}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            value={password}
            className="font-mono"
          />

          {error ? (
            <Text className="text-destructive text-sm">{error}</Text>
          ) : null}

          <Button
            disabled={loading || !email.trim() || password.length === 0}
            onPress={() => void handleSubmit()}
            className="mt-4">
            <Text>{loading ? 'Accediendo…' : 'Entrar'}</Text>
          </Button>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    gap: 24,
  },
  section: {
    gap: 8,
  },
  fields: {
    gap: 8,
  },
  expiredBanner: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fda4af',
    backgroundColor: '#fff1f2',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  expiredText: {
    fontSize: 13,
    fontFamily: 'GeistMono_500Medium',
    color: '#9f1239',
  },
});
