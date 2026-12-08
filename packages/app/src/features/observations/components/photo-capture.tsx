import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Image, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';

/** Con la cola sin conexión la foto se guarda en el teléfono: se pide la resolución más grande que no pase de 1920 px. */
function pickSize(sizes: string[]): string | undefined {
  return sizes
    .map((value) => ({ value, side: Math.max(...(/(\d+)x(\d+)/.exec(value)?.slice(1).map(Number) ?? [Infinity])) }))
    .filter((s) => s.side <= 1920)
    .sort((a, b) => b.side - a.side)[0]?.value;
}

export function PhotoCapture({ value, onChange }: { value: string | null; onChange: (base64: string | null) => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState<string | undefined>();
  const camera = useRef<CameraView>(null);
  const insets = useSafeAreaInsets();

  async function start() {
    const granted = permission?.granted || (await requestPermission()).granted;
    if (!granted) return toast.error('Sin permiso para usar la cámara');
    setReady(false);
    setOpen(true);
  }

  async function onReady() {
    const sizes = await camera.current?.getAvailablePictureSizesAsync().catch(() => []);
    setSize(pickSize(sizes ?? []));
    setReady(true);
  }

  async function shoot() {
    setBusy(true);
    try {
      const photo = await camera.current?.takePictureAsync({ base64: true, quality: 0.35 });
      if (photo?.base64) onChange(photo.base64);
      setOpen(false);
    } catch {
      toast.error('No se pudo tomar la foto');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      {value ? <Image source={{ uri: `data:image/jpg;base64,${value}` }} style={styles.preview} resizeMode="cover" /> : null}
      <Button variant="outline" label={value ? 'Tomar otra foto' : 'Agregar foto'} onPress={() => void start()} />
      {value ? <Button variant="outline" label="Quitar foto" onPress={() => onChange(null)} /> : null}
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.camera}>
          <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" pictureSize={size} onCameraReady={() => void onReady()} />
          <View style={[styles.actions, { paddingBottom: insets.bottom + 16 }]}>
            <Button variant="outline" label="Cancelar" onPress={() => setOpen(false)} />
            <Button label="Tomar foto" disabled={!ready} loading={busy} onPress={() => void shoot()} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  preview: { width: '100%', height: 200, borderRadius: 12 },
  camera: { flex: 1, backgroundColor: '#000', justifyContent: 'flex-end' },
  actions: { flexDirection: 'row', gap: 12, justifyContent: 'center', padding: 16 },
});
