import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { C, Fonts, Radius, Spacing } from '@/common/constants/theme';
import { useAuth } from '@/features/auth';
import { getAnimalById, getPenByCode } from '@/features/observations/lib/api';

export default function ScanScreen() {
  const { token, user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [loading, setLoading] = useState(false);
  const scannedRef = useRef(false);
  const insets = useSafeAreaInsets();

  const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId;

  // Al volver a esta pestaña (después de abrir una ficha) el escáner queda listo para otro código.
  useFocusEffect(
    useCallback(() => {
      scannedRef.current = false;
      setLoading(false);
    }, []),
  );

  async function handleBarcode({ data }: { data: string }) {
    if (scannedRef.current || loading || !token || !farmId) return;
    scannedRef.current = true;
    setLoading(true);

    try {
      if (data.startsWith('PEN-')) {
        const pen = await getPenByCode(token, farmId, data);
        router.push({ pathname: '/observe', params: { penId: pen.id, penCode: pen.code } });
      } else {
        const animal = await getAnimalById(token, farmId, data);
        router.push({ pathname: '/observe', params: { animalId: animal.id, earTag: animal.earTag } });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'QR no reconocido';
      Alert.alert('QR inválido', msg, [
        {
          text: 'Reintentar',
          onPress: () => {
            scannedRef.current = false;
            setLoading(false);
          },
        },
      ]);
    }
  }

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.center, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <Text style={styles.title}>Escanea una jaula o un animal</Text>
        <Text style={styles.sub}>Apunta al código QR y registra lo que viste. Para eso la app necesita la cámara.</Text>
        <Button label="Permitir cámara" onPress={() => void requestPermission()} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        onBarcodeScanned={loading ? undefined : handleBarcode}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      />
      <View style={styles.overlay}>
        <View style={styles.frame}>
          {CORNERS.map((c, i) => <View key={i} style={[styles.corner, c]} />)}
        </View>
        <Text style={styles.hint}>Apunta al QR de la jaula o del animal</Text>
      </View>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color="#fff" size="large" />
        </View>
      )}
    </View>
  );
}

const FRAME = 230;
const CORNERS: ViewStyle[] = [
  { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 18 },
  { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 18 },
  { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 18 },
  { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 18 },
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  frame: {
    width: FRAME,
    height: FRAME,
  },
  corner: { position: 'absolute', width: 44, height: 44, borderColor: '#fff' },
  hint: { marginTop: 28, paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.md, overflow: 'hidden', backgroundColor: C.primary, color: C.onPrimary, fontFamily: Fonts.semibold, fontSize: 13, lineHeight: 17 },
  title: { fontFamily: Fonts.display, fontSize: 20, lineHeight: 26, textAlign: 'center', color: C.text },
  sub: { fontFamily: Fonts.sans, fontSize: 13.5, lineHeight: 19, textAlign: 'center', color: C.textMuted, maxWidth: 300 },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
