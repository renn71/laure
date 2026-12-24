import { ISO_COLOR, ISO_STATUS, isPenAttention, type IsoKind } from '@greeet/shared/animals';
import type { Pick } from '@greeet/shared/scene3d';
import { KIND_META, type ExpandedBarn, type SitePen, type SitePlanItem } from '@greeet/shared/site-plan';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { Icon } from '@/common/components/icon';
import { Fonts, Radius, Spacing, type Palette } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { Button } from '@/components/ui/button';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

import { FarmCanvas, type CameraMemory, type SceneLabel } from './farm-canvas';
import { useFarmData, type PenOwner } from './use-farm-data';

const NONE: ReadonlySet<string> = new Set();
/** Rojo de "hay que hacer algo", igual que en la web. */
const TODO = '#E8452C';

/** Lo último que se miraba, para volver al mismo lugar al cambiar de pestaña o de vista. */
const last: { farmId: string | null; itemId: string | null; penId: string | null; camera: CameraMemory } = {
  farmId: null, itemId: null, penId: null, camera: { orbit: null, frame: null },
};
function recall(farmId: string | null) {
  if (last.farmId !== farmId) Object.assign(last, { farmId, itemId: null, penId: null, camera: { orbit: null, frame: null } });
  return last;
}

const inside = (outer: SitePlanItem, i: SitePlanItem) =>
  i.x + i.w / 2 >= outer.x && i.x + i.w / 2 <= outer.x + outer.w && i.y + i.h / 2 >= outer.y && i.y + i.h / 2 <= outer.y + outer.h;

/**
 * La granja en 3D, a pantalla completa. Tocar un galpón le levanta el techo; tocar una jaula muestra quién
 * vive ahí y el botón para abrir su ficha. Arriba, lo que hay que atender hoy.
 */
export function FarmView3D({
  data,
  farmId,
  initialBarnId,
  topInset,
  actions,
  onOpenPen,
  onUnsupported,
  canCreateBatch,
}: {
  data: ReturnType<typeof useFarmData>;
  farmId: string | null;
  /** Abre directamente este galpón. */
  initialBarnId?: string | null;
  /** Alto de la barra de estado: la escena pasa por debajo. */
  topInset: number;
  /** Botones de la pantalla, a la derecha de la única fila de arriba. */
  actions: ReactNode;
  onOpenPen: (o: PenOwner) => void;
  /** El celular no pudo iniciar los gráficos. */
  onUnsupported: () => void;
  canCreateBatch: boolean;
}) {
  const c = useTheme();
  const { model } = data;
  const [itemId, setItemId] = useState<string | null>(() => {
    const asked = initialBarnId && model?.plan.items.find((i) => i.refId === initialBarnId)?.id;
    const before = recall(farmId).itemId;
    return asked || (model?.plan.items.some((i) => i.id === before) ? before : null);
  });
  const [penId, setPenId] = useState<string | null>(() => (last.itemId === itemId && model?.owners.has(last.penId ?? '') ? last.penId : null));
  const [camera] = useState(() => recall(farmId).camera);
  const [flyPen, setFlyPen] = useState<string | null>(null);
  const [kind, setKind] = useState<IsoKind | null>(null);
  const [reframe, setReframe] = useState(0);
  const [turn, setTurn] = useState(0);
  /** Lista desplegada bajo la fila de arriba: lo que hay que atender o los estados del galpón. */
  const [todoOpen, setTodoOpen] = useState(false);
  /** La ayuda se va al primer toque: ya no hace falta y tapa la granja. */
  const [hint, setHint] = useState(true);

  const plan = model?.plan;
  const interiors = model?.interiors;
  const item = plan?.items.find((i) => i.id === itemId) ?? null;
  const open = interiors?.find((e) => e.itemId === itemId) ?? null;
  const owner = penId ? model?.owners.get(penId) ?? null : null;
  const pen = interiors?.flatMap((e) => e.pens).find((p) => p.id === penId) ?? null;

  const go = (id: string | null) => { setItemId(id); setPenId(null); setFlyPen(null); setKind(null); setTodoOpen(false); };
  const back = () => {
    if (todoOpen) { setTodoOpen(false); return; }
    if (penId) { setPenId(null); setFlyPen(null); return; }
    if (kind) { setKind(null); return; }
    go(null);
  };

  useEffect(() => { last.itemId = itemId; last.penId = penId; }, [itemId, penId]);

  // El botón "atrás" del teléfono retrocede un nivel antes de salir.
  useEffect(() => {
    if (!itemId && !penId) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const openIds = useMemo(() => {
    const ids = new Set<string>();
    for (const i of plan?.items ?? []) if (i.kind === 'BARN' && (i.id === itemId || (item?.kind === 'ENVIRONMENT' && inside(item, i)))) ids.add(i.id);
    return ids;
  }, [plan, item, itemId]);

  const view = useMemo(
    () => ({ openIds, selectedItemId: itemId, selectedPenId: penId, highlightIds: NONE, highlightKind: kind }),
    [openIds, itemId, penId, kind],
  );

  const todo = useMemo(
    () => (interiors ?? []).flatMap((e) => e.pens.filter(isPenAttention).map((p) => ({ pen: p, itemId: e.itemId, barn: plan?.items.find((i) => i.id === e.itemId)?.label ?? '' }))),
    [interiors, plan],
  );

  const legend = useMemo(() => {
    const n = new Map<IsoKind, number>();
    for (const p of open?.pens ?? []) n.set(p.kind, (n.get(p.kind) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]);
  }, [open]);

  const labels = useMemo<SceneLabel[]>(() => {
    if (!plan || !interiors) return [];
    const out: SceneLabel[] = [];
    for (const i of plan.items) {
      if (i.id === itemId || (item && !openIds.has(i.id))) continue; // de cerca, solo lo que se está mirando
      if (i.kind === 'BARN') out.push({ key: i.id, itemId: i.id, tap: true, node: <BarnTag c={c} item={i} inner={interiors.find((e) => e.itemId === i.id)} /> });
      else if (i.kind === 'WAREHOUSE' && i.label) out.push({ key: i.id, itemId: i.id, node: <Tag c={c} text={i.label} /> });
    }
    if (open) {
      for (const p of open.pens) {
        const on = p.id === penId;
        const idle = p.kind === 'empty' || p.kind === 'maintenance';
        if (!on && (idle || (kind && kind !== p.kind))) continue;
        out.push({ key: p.id, penId: p.id, pinned: on, node: <PenTag c={c} pen={p} active={on} /> });
      }
    }
    return out;
  }, [plan, interiors, item, itemId, openIds, open, penId, kind, c]);

  if (data.error) {
    return (
      <View style={styles.center}>
        <Text style={{ color: c.textMuted, textAlign: 'center' }}>No se pudo cargar la granja.</Text>
        <Button size="sm" label="Reintentar" icon="refresh" onPress={() => void data.retry()} />
      </View>
    );
  }
  if (!plan || !interiors) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={c.primaryStrong} size="large" />
        <Text style={{ color: c.textMuted }}>Armando tu granja…</Text>
      </View>
    );
  }
  if (plan.items.length === 0) {
    return (
      <View style={styles.center}>
        <Icon name="warehouse" size={36} color={c.textSubtle} />
        <Text style={{ color: c.text, fontFamily: Fonts.semibold }}>Todavía no hay galpones</Text>
        <Text style={{ color: c.textMuted, textAlign: 'center' }}>Cuando se registren en la web, tu granja aparecerá aquí en 3D con sus animales.</Text>
      </View>
    );
  }

  const onPick = (p: Pick | null) => {
    setTodoOpen(false);
    setHint(false);
    // Tocar el campo solo suelta la jaula: salir del galpón es con el botón, para no perder el acercamiento.
    if (!p) { setPenId(null); return; }
    void Haptics.selectionAsync().catch(() => undefined);
    if (p.penId) {
      if (p.itemId !== itemId) go(p.itemId);
      setPenId(p.penId === penId ? null : p.penId);
      setFlyPen(null);
      return;
    }
    if (p.itemId === itemId) { if (penId) setPenId(null); return; }
    const hit = plan.items.find((i) => i.id === p.itemId);
    if (hit?.kind === 'ROAD' || (item && hit?.kind !== 'BARN')) { setPenId(null); return; }
    go(p.itemId);
  };

  const title = item ? item.label || KIND_META[item.kind].label : '';
  const busy = open?.pens.filter((p) => p.kind !== 'empty' && p.kind !== 'maintenance').length ?? 0;
  const idle = pen?.kind === 'empty' || pen?.kind === 'maintenance';
  const action = !owner || !pen
    ? null
    : owner.mother ? 'Abrir ficha' : owner.batch ? 'Abrir lote' : pen.kind === 'empty' && canCreateBatch && ['NURSERY', 'REARING', 'GROWING', 'FINISHING'].includes(owner.envType) ? 'Crear lote aquí' : 'Ver jaula';

  return (
    <View style={styles.fill}>
      <FarmCanvas
        plan={plan}
        interiors={interiors}
        view={view}
        night={false}
        memory={camera}
        focusId={itemId}
        focusPenId={flyPen}
        reframe={reframe}
        turn={turn}
        insets={{ top: topInset + 48, bottom: item ? 66 : 20 }}
        labels={labels}
        onPick={onPick}
        onError={onUnsupported}
      />

      {/* Arriba, una sola fila: dónde estoy (o lo que hay que atender) y los botones */}
      <View style={[styles.top, { top: topInset + 4 }]} pointerEvents="box-none">
        <View style={styles.row} pointerEvents="box-none">
          <View style={[styles.place, { backgroundColor: c.surface }]}>
            {item ? (
              <Pressable accessibilityLabel="Volver" hitSlop={6} onPress={back} style={styles.back}>
                <Icon name="arrow-left" size={18} color={c.primaryStrong} strokeWidth={2.5} />
              </Pressable>
            ) : null}
            <Pressable
              disabled={item ? !legend.length : !todo.length}
              onPress={() => setTodoOpen((v) => !v)}
              accessibilityLabel={item ? `${title}, ${busy} de ${open?.pens.length ?? 0} jaulas ocupadas` : undefined}
              accessibilityState={{ expanded: todoOpen }}
              style={[styles.placeMain, item && { paddingLeft: 0 }]}>
              {kind ? <View style={[styles.dot, { backgroundColor: ISO_COLOR[kind] }]} /> : null}
              {item ? null : (
                <View style={[styles.count, { backgroundColor: todo.length ? TODO : c.success }]}>
                  {todo.length ? <Text style={styles.countText}>{todo.length}</Text> : <Icon name="check" size={12} color="#fff" />}
                </View>
              )}
              <Text numberOfLines={1} style={[styles.pillTitle, { color: c.text, flexShrink: 1 }]}>{item ? title : todo.length ? 'Por atender' : 'Todo al día'}</Text>
              {open ? <Text style={[styles.pillSub, { color: c.textMuted }]}>{busy}/{open.pens.length}</Text> : null}
              {(item ? legend.length : todo.length) ? <Icon name={todoOpen ? 'chevron-up' : 'chevron-down'} size={15} color={c.textMuted} /> : null}
            </Pressable>
          </View>
          {actions}
        </View>
        {todoOpen ? (
          <View style={[styles.menu, { backgroundColor: c.surface }]}>
            <ScrollView style={{ maxHeight: 280, flexGrow: 0 }}>
              {item
                ? legend.map(([k, n], i) => (
                  <Pressable
                    key={k}
                    accessibilityState={{ selected: kind === k }}
                    onPress={() => { setKind(kind === k ? null : k); setPenId(null); setTodoOpen(false); }}
                    style={({ pressed }) => [styles.todoItem, { borderTopColor: c.border, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, minWidth: 190 }, (pressed || kind === k) && { backgroundColor: c.surfaceMuted }]}>
                    <View style={[styles.dot, { backgroundColor: ISO_COLOR[k] }]} />
                    <Text style={[styles.chipText, { color: c.text, flex: 1 }]}>{ISO_STATUS[k]}</Text>
                    <Text style={[styles.chipText, { color: c.textMuted }]}>{n}</Text>
                    {kind === k ? <Icon name="x" size={14} color={c.textMuted} /> : null}
                  </Pressable>
                ))
                : todo.map((t, i) => (
                  <Pressable
                    key={t.pen.id}
                    onPress={() => { go(t.itemId); setPenId(t.pen.id); setFlyPen(t.pen.id); }}
                    style={({ pressed }) => [styles.todoItem, { borderTopColor: c.border, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }, pressed && { backgroundColor: c.surfaceMuted }]}>
                    <View style={[styles.dot, { backgroundColor: ISO_COLOR[t.pen.kind] }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.chipText, { color: c.text, fontSize: 13 }]}>{t.pen.kind === 'motherWeanReady' ? 'Destetar' : 'Atender parto'} · {t.pen.label}</Text>
                      <Text numberOfLines={1} style={[styles.pillSub, { color: c.textMuted }]}>{t.barn} · {t.pen.code}</Text>
                    </View>
                    <Icon name="chevron-right" size={15} color={c.textSubtle} />
                  </Pressable>
                ))}
            </ScrollView>
          </View>
        ) : null}
      </View>

      {/* Abajo: botones de cámara y ficha corta de lo elegido */}
      <View style={styles.bottom} pointerEvents="box-none">
        <View style={styles.tools} pointerEvents="box-none">
          {hint && !pen ? (
            <View style={styles.hint} pointerEvents="none">
              <Text style={styles.hintText}>{open ? 'Toca una jaula para ver quién vive ahí' : 'Toca un galpón para ver adentro'}</Text>
            </View>
          ) : <View style={{ flex: 1 }} pointerEvents="none" />}
          <View style={[styles.camera, { backgroundColor: c.surface }]}>
            <Pressable accessibilityLabel="Girar la vista" onPress={() => setTurn((n) => n + 1)} style={styles.tool}>
              <Icon name="rotate-cw" size={16} color={c.primaryStrong} strokeWidth={2.4} />
            </Pressable>
            <Pressable accessibilityLabel="Volver a centrar" onPress={() => setReframe((n) => n + 1)} style={styles.tool}>
              <Icon name="maximize" size={16} color={c.primaryStrong} strokeWidth={2.4} />
            </Pressable>
          </View>
        </View>
        {pen && owner ? (
          <Animated.View key={pen.id} entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(140)} style={[styles.card, { backgroundColor: c.surface }]}>
            <View style={[styles.stripe, { backgroundColor: ISO_COLOR[pen.kind] }]} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text numberOfLines={1} style={[styles.cardTitle, { color: c.text }]}>{idle ? `Jaula ${pen.code}` : pen.label}</Text>
              <View style={styles.cardLine}>
                <View style={[styles.status, { backgroundColor: ISO_COLOR[pen.kind] }]}><Text style={styles.statusText}>{ISO_STATUS[pen.kind]}</Text></View>
                <Text numberOfLines={1} style={[styles.pillSub, { color: c.textMuted, flexShrink: 1 }]}>
                  {owner.batch && !owner.mother ? `${owner.batch.currentQuantity} animales` : idle ? '' : pen.code}
                </Text>
              </View>
            </View>
            {action ? <Button size="sm" variant="primary" label={action} onPress={() => onOpenPen(owner)} /> : null}
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

function Tag({ c, text }: { c: Palette; text: string }) {
  return (
    <View style={[styles.tag, { backgroundColor: c.surface }]} pointerEvents="none">
      <Text style={[styles.tagSub, { color: c.textMuted }]}>{text}</Text>
    </View>
  );
}

function BarnTag({ c, item, inner }: { c: Palette; item: SitePlanItem; inner?: ExpandedBarn }) {
  const pens = inner?.pens ?? [];
  const counts = new Map<IsoKind, number>();
  for (const p of pens) if (p.kind !== 'empty' && p.kind !== 'maintenance') counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1);
  const busy = [...counts.values()].reduce((a, b) => a + b, 0);
  const todo = pens.filter(isPenAttention).length;
  return (
    <View accessibilityLabel={`${item.label}, ${busy} de ${pens.length} jaulas ocupadas`} style={[styles.tag, { backgroundColor: c.surface }]}>
      <Text numberOfLines={1} style={[styles.tagTitle, { color: c.text }]}>
        {item.label.replace(/^Galp[oó]n\s+/i, '') || 'Galpón'} <Text style={[styles.tagSub, { color: c.textMuted }]}>{busy}/{pens.length}</Text>
      </Text>
      <View style={[styles.bar, { backgroundColor: c.surfacePressed }]}>
        {[...counts].map(([k, n]) => <View key={k} style={{ flex: n, backgroundColor: ISO_COLOR[k] }} />)}
        <View style={{ flex: Math.max(0.001, pens.length - busy) }} />
      </View>
      {todo > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{todo}</Text></View> : null}
    </View>
  );
}

function PenTag({ c, pen, active }: { c: Palette; pen: SitePen; active: boolean }) {
  const todo = isPenAttention(pen);
  const idle = pen.kind === 'empty' || pen.kind === 'maintenance';
  return (
    <View pointerEvents="none" style={[styles.tag, { backgroundColor: c.surface }, active && { borderWidth: 2, borderColor: c.text }]}>
      <View style={styles.cardLine}>
        <View style={[styles.dotSm, { backgroundColor: ISO_COLOR[pen.kind] }]} />
        <Text style={[styles.tagTitle, { color: c.text }]}>{pen.label}</Text>
      </View>
      {todo ? (
        <Text style={[styles.tagSub, { color: c.danger, fontFamily: Fonts.bold }]}>{pen.kind === 'motherWeanReady' ? 'Destetar' : 'Parto hoy'}</Text>
      ) : idle ? null : pen.sub ? (
        <Text style={[styles.tagSub, { color: c.textMuted }]}>{pen.sub}</Text>
      ) : null}
    </View>
  );
}

const lift = { shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 } as const;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  top: { position: 'absolute', left: 10, right: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  place: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', height: 38, borderRadius: Radius.md, ...lift },
  back: { width: 36, height: 38, alignItems: 'center', justifyContent: 'center' },
  placeMain: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, paddingHorizontal: 10 },
  menu: { alignSelf: 'flex-start', borderRadius: Radius.md, overflow: 'hidden', ...lift },
  pillTitle: { fontSize: 13, lineHeight: 17, fontFamily: Fonts.bold },
  pillSub: { fontSize: 11, lineHeight: 14, fontFamily: Fonts.medium },
  chipText: { fontSize: 12, lineHeight: 16, fontFamily: Fonts.semibold },
  dot: { width: 9, height: 9, borderRadius: 3 },
  dotSm: { width: 8, height: 8, borderRadius: 4 },
  todoItem: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, minWidth: 250, paddingHorizontal: 12 },
  count: { minWidth: 20, height: 20, borderRadius: 7, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#fff', fontSize: 11.5, lineHeight: 15, fontFamily: Fonts.bold },
  bottom: { position: 'absolute', left: 10, right: 10, bottom: 10, gap: 8 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  camera: { flexDirection: 'row', borderRadius: Radius.md, marginLeft: 'auto', ...lift },
  tool: { width: 40, height: 38, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, padding: 10, borderRadius: Radius.lg, ...lift },
  stripe: { width: 4, alignSelf: 'stretch', borderRadius: 3 },
  cardTitle: { fontSize: 15, lineHeight: 19, fontFamily: Fonts.display },
  cardLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  status: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  statusText: { color: '#0F172A', fontSize: 11, lineHeight: 15, fontFamily: Fonts.semibold },
  hint: { flexShrink: 1, borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: 'rgba(10,31,61,0.82)' },
  hintText: { color: '#fff', fontSize: 12, lineHeight: 16, fontFamily: Fonts.semibold },
  tag: { maxWidth: 170, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 3, alignItems: 'center', ...lift },
  tagTitle: { fontSize: 11.5, lineHeight: 15, fontFamily: Fonts.bold },
  tagSub: { fontSize: 11, lineHeight: 14, fontFamily: Fonts.medium },
  bar: { flexDirection: 'row', height: 4, alignSelf: 'stretch', minWidth: 56, borderRadius: 3, overflow: 'hidden', marginTop: 2, marginBottom: 2 },
  badge: { position: 'absolute', top: -7, right: -7, minWidth: 18, height: 18, borderRadius: 6, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: TODO },
  badgeText: { color: '#fff', fontSize: 11, lineHeight: 14, fontFamily: Fonts.bold },
});
