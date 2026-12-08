import { Maximize2, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { G, Polygon, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import {
  buildIsoScene,
  ISO_COLOR,
  ISO_STATUS,
  pointsAttr,
  shade,
  type IsoPenInput,
} from '@/features/monitor/lib/iso';

function IconButton({
  onPress,
  disabled,
  label,
  children,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      hitSlop={6}
      style={[styles.iconBtn, disabled && { opacity: 0.35 }]}>
      {children}
    </Pressable>
  );
}

export function Barn3D({
  rows,
  cols,
  pens,
  onPenPress,
}: {
  rows: number;
  cols: number;
  pens: IsoPenInput[];
  onPenPress: (penId: string) => void;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const [rot, setRot] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const scene = useMemo(() => buildIsoScene(rows, cols, pens, rot), [rows, cols, pens, rot]);
  const { viewBox: vb, slab } = scene;
  const selected = scene.boxes.find((b) => b.id === selectedId) ?? null;

  // Escala base: que el galpón completo entre en el ancho de pantalla; el zoom la multiplica.
  const fit = Math.min(1.3, (screenWidth - Spacing.four * 2) / vb.w);
  const width = vb.w * fit * zoom;
  const height = vb.h * fit * zoom;

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <IconButton label="Girar a la izquierda" onPress={() => setRot((r) => (r + 3) % 4)}>
          <RotateCcw size={18} color="#334155" />
        </IconButton>
        <IconButton label="Girar a la derecha" onPress={() => setRot((r) => (r + 1) % 4)}>
          <RotateCw size={18} color="#334155" />
        </IconButton>
        <IconButton label="Alejar" disabled={zoom <= 0.8} onPress={() => setZoom((z) => Math.max(0.8, +(z - 0.3).toFixed(1)))}>
          <ZoomOut size={18} color="#334155" />
        </IconButton>
        <IconButton label="Acercar" disabled={zoom >= 2.6} onPress={() => setZoom((z) => Math.min(2.6, +(z + 0.3).toFixed(1)))}>
          <ZoomIn size={18} color="#334155" />
        </IconButton>
        <IconButton
          label="Restablecer vista"
          onPress={() => {
            setZoom(1);
            setRot(0);
          }}>
          <Maximize2 size={18} color="#334155" />
        </IconButton>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.canvas}>
        <Svg width={width} height={height} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} onPress={() => setSelectedId(null)}>
          <Polygon points={pointsAttr(slab.left)} fill="#94a3b8" />
          <Polygon points={pointsAttr(slab.right)} fill="#64748b" />
          <Polygon points={pointsAttr(slab.top)} fill="#cbd5e1" stroke="#94a3b8" strokeWidth={1} />

          {scene.boxes.map((b) => {
            const base = ISO_COLOR[b.kind];
            const isSel = selectedId === b.id;
            return (
              <G key={b.id} y={isSel ? -4 : 0} onPress={() => setSelectedId(b.id)}>
                <Polygon points={pointsAttr(b.left)} fill={shade(base, 0.8)} />
                <Polygon points={pointsAttr(b.right)} fill={shade(base, 0.62)} />
                <Polygon
                  points={pointsAttr(b.top)}
                  fill={shade(base, isSel ? 1.08 : 1)}
                  stroke={isSel ? '#0f172a' : 'rgba(15,23,42,0.25)'}
                  strokeWidth={isSel ? 2 : 0.8}
                  strokeLinejoin="round"
                />
                <SvgText x={b.center.x} y={b.center.y + (b.sub ? -1 : 4)} textAnchor="middle" fontSize={11} fontWeight="bold" fill="#0f172a">
                  {b.label}
                </SvgText>
                {b.sub ? (
                  <SvgText x={b.center.x} y={b.center.y + 10} textAnchor="middle" fontSize={9} fontWeight="600" fill="#1e293b">
                    {b.sub}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
          {rot === 0 ? (
            <SvgText
              x={(slab.left[0].x + slab.left[1].x) / 2 - 16}
              y={(slab.left[0].y + slab.left[1].y) / 2 + 30}
              textAnchor="middle"
              fontSize={10}
              fill="#64748b">
              ▲ ENTRADA
            </SvgText>
          ) : null}
        </Svg>
      </ScrollView>

      {selected ? (
        <View style={styles.panel}>
          <View style={[styles.swatch, { backgroundColor: ISO_COLOR[selected.kind] }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.panelTitle}>
              Jaula {selected.code} · F{selected.row}·C{selected.col}
            </Text>
            <Text style={styles.panelSub} numberOfLines={2}>
              {ISO_STATUS[selected.kind]}
              {selected.label !== selected.code ? ` · ${selected.label}` : ''}
              {selected.sub && selected.sub !== selected.code ? ` · ${selected.sub}` : ''}
            </Text>
          </View>
          {selected.action ? (
            <Pressable style={styles.actionBtn} onPress={() => onPenPress(selected.id)}>
              <Text style={styles.actionText}>{selected.action}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <Text style={styles.hint}>Toca una jaula para ver su estado y abrir su ficha.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvas: { flexGrow: 1, justifyContent: 'center', paddingVertical: Spacing.two },
  hint: { fontSize: 12, fontFamily: 'GeistMono_400Regular', color: '#94a3b8', textAlign: 'center' },
  panel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
  },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  panelTitle: { fontSize: 13, fontFamily: 'GeistMono_700Bold', color: '#0f172a' },
  panelSub: { fontSize: 11, fontFamily: 'GeistMono_400Regular', color: '#64748b' },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, backgroundColor: '#0f172a' },
  actionText: { fontSize: 12, fontFamily: 'GeistMono_600SemiBold', color: '#fff' },
});
