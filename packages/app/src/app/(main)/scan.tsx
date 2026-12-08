import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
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
        <Text variant="p" className="text-center mb-4">
          Se necesita permiso de cámara para escanear QR.
        </Text>
        <Button onPress={requestPermission}>
          <Text>Permitir cámara</Text>
        </Button>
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
        <View style={styles.frame} />
        <Text className="text-white text-sm text-center mt-4">
          Apunta al código QR del animal o jaula
        </Text>
      </View>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color="#fff" size="large" />
        </View>
      )}
    </View>
  );
}

const FRAME = 220;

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
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: 12,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
