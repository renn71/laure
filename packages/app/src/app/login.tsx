import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/common/components/icon';
import { Fonts, Spacing, Type } from '@/common/constants/theme';
import { useLayout } from '@/common/hooks/use-layout';
import { useTheme } from '@/common/hooks/use-theme';
import { LogoMark } from '@/components/brand/logo-mark';
import { Button } from '@/components/ui/button';
import { Banner } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/fields';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/fields';
import { Text } from '@/components/ui/text';
import { needsFarmSelection, useAuth } from '@/features/auth';

export default function LoginScreen() {
  const { signIn, isReady, token, user, sessionExpired } = useAuth();
  const nav = useRouter();
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const { gutter } = useLayout();
  const passRef = useRef<TextInput>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isReady || !token) return;
    if (needsFarmSelection(user)) nav.replace('/select-farm');
    else nav.replace('/home');
  }, [isReady, token, user, nav]);

  async function handleSubmit(): Promise<void> {
    if (!email.trim() || !password) {
      setError('Escribe tu correo y contraseña.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      nav.replace('/');
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      setError(
        /fetch|network|timeout|abort/i.test(msg)
          ? 'No hay conexión con el servidor. Revisa la señal e inténtalo de nuevo.'
          : msg && !/^HTTP/.test(msg)
            ? msg
            : 'Correo o contraseña incorrectos.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: gutter, paddingVertical: Spacing.five }}>
          <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: Spacing.four }}>
            <View style={{ gap: 12 }}>
              <LogoMark size={64} />
              <Text style={{ ...Type.display, fontSize: 32, lineHeight: 38, color: c.text }} accessibilityRole="header">
                Dehesa campo
              </Text>
              <Text style={{ fontFamily: Fonts.sans, fontSize: 16, lineHeight: 22, color: c.textMuted }}>
                Entra con la misma cuenta que usas en la web de la granja.
              </Text>
            </View>

            {sessionExpired ? (
              <Banner tone="warning" icon="clock" title="Tu sesión expiró" message="Vuelve a iniciar sesión para continuar." />
            ) : null}
            {error ? <Banner tone="danger" message={error} /> : null}

            <View style={{ gap: Spacing.three }}>
              <TextField
                label="Correo"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="username"
                editable={!loading}
                value={email}
                onChangeText={setEmail}
                placeholder="tu@correo.com"
                returnKeyType="next"
                onSubmitEditing={() => passRef.current?.focus()}
                submitBehavior="submit"
              />
              <FormField label="Contraseña">
                <View style={{ justifyContent: 'center' }}>
                  <Input
                    ref={passRef}
                    secureTextEntry={!showPass}
                    autoComplete="password"
                    textContentType="password"
                    editable={!loading}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    returnKeyType="go"
                    onSubmitEditing={() => void handleSubmit()}
                    style={{ paddingRight: 52 }}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onPress={() => setShowPass((v) => !v)}
                    hitSlop={8}
                    style={{ position: 'absolute', right: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={showPass ? 'eye-off' : 'eye'} size={20} color={c.textMuted} />
                  </Pressable>
                </View>
              </FormField>
            </View>

            <Button size="lg" label="Entrar" icon="arrow-right" loading={loading} onPress={() => void handleSubmit()} haptic block />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
