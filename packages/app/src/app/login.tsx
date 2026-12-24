import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/common/components/icon';
import { C, Fonts, Spacing } from '@/common/constants/theme';
import { useKeyboardOpen } from '@/common/hooks/use-keyboard-open';
import { useLayout } from '@/common/hooks/use-layout';
import { LogoMark } from '@/components/brand/logo-mark';
import { Button } from '@/components/ui/button';
import { Banner } from '@/components/ui/feedback';
import { FormField, TextField } from '@/components/ui/fields';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { needsFarmSelection, useAuth } from '@/features/auth';

const PEN = 46;
/** Jaulas "ocupadas" del dibujo: fila,columna. */
const FILLED = new Set(['0,1', '0,5', '1,3', '1,6', '2,0', '2,4', '3,2', '3,6', '4,5', '5,1', '6,3']);
const MARKED = new Set(['1,4', '4,2']);

/** Fondo del encabezado: un plano de jaulas visto desde arriba, como en la granja. */
function PenPattern() {
  return (
    <View pointerEvents="none" accessible={false} style={{ position: 'absolute', top: -14, right: -18, width: PEN * 7 + 60, gap: 6 }}>
      {Array.from({ length: 9 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 6, marginTop: r > 0 && r % 2 === 0 ? 16 : 0, opacity: Math.max(0.06, 1 - r * 0.17) }}>
          {Array.from({ length: 7 }, (_, k) => {
            const id = `${r},${k}`;
            return (
              <View
                key={id}
                style={{
                  width: PEN,
                  height: PEN,
                  borderRadius: 9,
                  backgroundColor: MARKED.has(id) ? C.accent : FILLED.has(id) ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.2)',
                }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

export default function LoginScreen() {
  const { signIn, isReady, token, user, sessionExpired } = useAuth();
  const nav = useRouter();
  const insets = useSafeAreaInsets();
  const { gutter } = useLayout();
  const passRef = useRef<TextInput>(null);

  const typing = useKeyboardOpen();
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
    <View style={{ flex: 1, backgroundColor: C.primary }}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
          <View style={{ flex: 1, minHeight: 230, justifyContent: 'flex-end', overflow: 'hidden', paddingTop: insets.top + 24, paddingHorizontal: gutter + 8, paddingBottom: 30 }}>
            {typing ? null : <PenPattern />}
            <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: 14 }}>
              <LogoMark size={52} />
              <Text style={{ fontFamily: Fonts.display, fontSize: 38, lineHeight: 42, letterSpacing: -1.4, color: C.onPrimary }} accessibilityRole="header">
                Desa
              </Text>
              <Text style={{ fontFamily: Fonts.semibold, fontSize: 14.5, lineHeight: 20, color: C.onPrimary }}>
                Tu granja, jaula por jaula, en el bolsillo.
              </Text>
            </View>
          </View>
          <View style={{ backgroundColor: C.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: gutter + 8, paddingTop: 24, paddingBottom: insets.bottom + 24 }}>
          <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: Spacing.four }}>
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
                    <Icon name={showPass ? 'eye-off' : 'eye'} size={17} color={C.textMuted} />
                  </Pressable>
                </View>
              </FormField>
            </View>

            <Button size="lg" label="Entrar" loading={loading} onPress={() => void handleSubmit()} haptic block />
            <Text style={{ fontFamily: Fonts.sans, fontSize: 12, lineHeight: 17, color: C.textMuted, textAlign: 'center' }}>
              Es la misma cuenta que usas en la web de la granja.
            </Text>
          </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
