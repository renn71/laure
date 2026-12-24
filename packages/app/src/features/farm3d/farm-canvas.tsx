import { FarmWorld, frameBox, orbitPosition, type Orbit, type Pick, type WorldView } from '@greeet/shared/scene3d';
import type { ExpandedBarn, SitePlan } from '@greeet/shared/site-plan';
import { useFocusEffect } from 'expo-router';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AppState, PixelRatio, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import * as THREE from 'three';

const FOV = 40;
const POLAR = (52 * Math.PI) / 180;
const MAX_POLAR = (70 * Math.PI) / 180;
/** Ángulos desde los que se ven los portones y la cara de los animales; se usa el que mejor llena la pantalla. */
const ANGLES = [Math.PI / 5, Math.PI / 2.5, Math.PI / 2.1];
/** En pantallas muy densas se dibuja a 2,2 píxeles por dp y se amplía: casi no se nota y cuesta la mitad. */
const SHRINK = Math.max(1, PixelRatio.get() / 2.2);
/** Ancho en dp que debe tener una jaula para que entre su etiqueta. */
const PEN_LABEL_DP = 46;
const LABEL_W = 180;
const LABEL_H = 64;

/** Dónde quedó la cámara. Vive fuera del lienzo: Android lo destruye cada vez que se sale de la pantalla. */
export type CameraMemory = {
  orbit: Orbit | null;
  /** Qué estaba encuadrando; si al volver es lo mismo, la cámara no se mueve. */
  frame: string | null;
};

export type SceneLabel = {
  key: string;
  itemId?: string;
  penId?: string;
  /** Tocar la etiqueta elige el elemento. */
  tap?: boolean;
  /** Se muestra aunque la jaula se vea chica (elegida). */
  pinned?: boolean;
  node: ReactNode;
};

type Props = {
  plan: SitePlan;
  interiors: ExpandedBarn[];
  view: WorldView;
  night: boolean;
  focusId: string | null;
  focusPenId: string | null;
  /** Cambia para volver a encuadrar. */
  reframe: number;
  /** Cada cambio gira la vista un cuarto de vuelta. */
  turn: number;
  /** Alto tapado arriba y abajo por paneles: la escena se centra en lo que queda libre. */
  insets: { top: number; bottom: number };
  labels: SceneLabel[];
  onPick: (p: Pick | null) => void;
  memory: CameraMemory;
  onError: () => void;
};

type Engine = {
  gl: ExpoWebGLRenderingContext;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  world: FarmWorld | null;
  orbit: Orbit;
  goal: Orbit | null;
  /** Impulso al soltar el dedo (metros por segundo sobre el piso). */
  glide: { x: number; z: number } | null;
  /** Momento del último toque: mientras se usa va a 60 cuadros, en reposo a 30 para cuidar la batería. */
  touched: number;
};

/** three espera un <canvas>; en el celular solo hace falta esto. */
function fakeCanvas(gl: ExpoWebGLRenderingContext) {
  return {
    width: gl.drawingBufferWidth,
    height: gl.drawingBufferHeight,
    clientWidth: gl.drawingBufferWidth,
    clientHeight: gl.drawingBufferHeight,
    style: {},
    addEventListener() {},
    removeEventListener() {},
    getContext: () => gl,
  } as unknown as HTMLCanvasElement;
}

type Size = { width: number; height: number };

/**
 * Punto del piso bajo un punto de la pantalla. Cerca del horizonte el rayo se inclina hacia abajo: así
 * siempre hay un punto y nunca salta de golpe a cientos de metros.
 */
function groundAt(e: Engine, x: number, y: number, size: Size): THREE.Vector3 {
  orbitPosition(e.orbit, e.camera.position);
  e.camera.lookAt(e.orbit.target);
  e.camera.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), e.camera);
  const { origin, direction: d } = ray.ray;
  return new THREE.Vector3(origin.x, 0, origin.z).addScaledVector(new THREE.Vector3(d.x, 0, d.z), origin.y / Math.max(0.15, -d.y));
}

/** Los dedos vistos como uno solo: punto medio, separación y ángulo entre los dos primeros. */
type Hand = { n: number; x: number; y: number; span: number; angle: number };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Gestos como en un mapa: un dedo arrastra el piso, dos dedos acercan, giran y mueven a la vez, y dos dedos
 * subiendo o bajando juntos inclinan. Todo se calcula desde cómo estaba la cámara al apoyar los dedos, así
 * no se acumulan errores; cada vez que entra o sale un dedo se empieza de nuevo desde donde quedó.
 */
function buildTouch(engine: RefObject<Engine | null>, latest: RefObject<Props>, size: RefObject<Size>, spots: SharedValue<number[]>) {
  let from: { hand: Hand; orbit: Orbit; ground: THREE.Vector3; mode: 'free' | 'wait' | 'zoom' | 'tilt' } | null = null;
  /** Sigue siendo un toque: un solo dedo, corto y casi quieto. */
  let tap: { x: number; y: number; at: number } | null = null;
  let multi = false;
  let trail: { x: number; z: number; at: number }[] = [];

  const read = (ev: GestureResponderEvent): Hand | null => {
    const t = [...ev.nativeEvent.touches].sort((a, b) => Number(a.identifier) - Number(b.identifier));
    if (!t.length) return null;
    const [p, q] = t;
    if (!q) return { n: 1, x: p.locationX, y: p.locationY, span: 1, angle: 0 };
    const dx = q.locationX - p.locationX;
    const dy = q.locationY - p.locationY;
    return { n: 2, x: (p.locationX + q.locationX) / 2, y: (p.locationY + q.locationY) / 2, span: Math.max(24, Math.hypot(dx, dy)), angle: Math.atan2(dy, dx) };
  };

  const begin = (e: Engine, hand: Hand) => {
    from = {
      hand,
      orbit: { ...e.orbit, target: e.orbit.target.clone() },
      ground: groundAt(e, hand.x, hand.y, size.current),
      mode: hand.n > 1 ? 'wait' : 'free',
    };
    trail = [];
  };

  const start = (ev: GestureResponderEvent) => {
    const e = engine.current;
    const hand = read(ev);
    if (!e || !hand) return;
    e.touched = performance.now();
    e.glide = null;
    if (hand.n > 1) { multi = true; tap = null; e.goal = null; }
    else { multi = false; tap = { x: hand.x, y: hand.y, at: performance.now() }; }
    begin(e, hand);
  };

  const move = (ev: GestureResponderEvent) => {
    const e = engine.current;
    const hand = read(ev);
    if (!e || !hand) return;
    const now = performance.now();
    e.touched = now;
    if (tap) {
      if (Math.hypot(hand.x - tap.x, hand.y - tap.y) < 9) return;
      tap = null;
      begin(e, hand); // arranca desde aquí para que la vista no dé un salto
    }
    if (!from || from.hand.n !== hand.n) begin(e, hand);
    if (!from) return;
    e.goal = null;
    const o = e.orbit;
    const h0 = from.hand;
    const p = latest.current.plan;

    if (from.mode === 'wait') {
      const spread = Math.abs(hand.span - h0.span);
      const twist = Math.abs(wrap(hand.angle - h0.angle)) * (h0.span / 2);
      const slide = Math.abs(hand.y - h0.y);
      if (Math.max(spread, twist, Math.hypot(hand.x - h0.x, hand.y - h0.y)) < 8) return;
      begin(e, hand);
      from.mode = slide > 7 && slide > spread * 2 && slide > twist * 2 && slide > Math.abs(hand.x - h0.x) * 1.5 ? 'tilt' : 'zoom';
      return;
    }
    if (from.mode === 'tilt') {
      o.polar = THREE.MathUtils.clamp(from.orbit.polar - (hand.y - h0.y) * 0.006, 0.05, MAX_POLAR);
      return;
    }
    if (from.mode === 'zoom') {
      o.distance = THREE.MathUtils.clamp((from.orbit.distance * h0.span) / hand.span, 5, Math.max(p.width, p.height, 30) * 4);
      o.azimuth = from.orbit.azimuth + wrap(hand.angle - h0.angle);
    }
    // El punto del piso que se agarró queda siempre bajo los dedos.
    o.target.copy(from.orbit.target);
    const under = groundAt(e, hand.x, hand.y, size.current);
    o.target.x = THREE.MathUtils.clamp(o.target.x + from.ground.x - under.x, -p.width * 0.7, p.width * 0.7);
    o.target.z = THREE.MathUtils.clamp(o.target.z + from.ground.z - under.z, -p.height * 0.7, p.height * 0.7);
    trail.push({ x: o.target.x, z: o.target.z, at: now });
    while (trail.length > 1 && now - trail[0].at > 90) trail.shift();
  };

  const end = (ev: GestureResponderEvent) => {
    const e = engine.current;
    if (!e) return;
    const now = performance.now();
    e.touched = now;
    const hand = read(ev);
    if (hand) { begin(e, hand); return; } // queda un dedo apoyado: sigue desde donde está
    const a = trail[0];
    const b = trail[trail.length - 1];
    if (!multi && a && b && b.at - a.at > 20 && now - b.at < 50) {
      const s = (b.at - a.at) / 1000;
      e.glide = { x: (b.x - a.x) / s, z: (b.z - a.z) / s };
    }
    const hit = tap && now - tap.at < 350 ? tap : null;
    from = null;
    tap = null;
    trail = [];
    if (!hit || !e.world) return;
    // Primero las etiquetas de los galpones, que flotan por encima de la escena.
    const s = spots.value;
    const tag = latest.current.labels.findIndex((l, i) => l.itemId && l.tap && s[i * 3 + 2] === 1 && Math.abs(hit.x - s[i * 3]) < 54 && hit.y > s[i * 3 + 1] - 46 && hit.y < s[i * 3 + 1] + 6);
    if (tag >= 0) { latest.current.onPick({ itemId: latest.current.labels[tag].itemId!, penId: null }); return; }
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((hit.x / size.current.width) * 2 - 1, 1 - (hit.y / size.current.height) * 2), e.camera);
    latest.current.onPick(e.world.pick(ray.ray));
  };

  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderStart: start,
    onResponderMove: move,
    onResponderEnd: end,
    onResponderTerminate: () => { from = null; tap = null; trail = []; },
  };
}

/** Lienzo 3D que se maneja con los dedos como un mapa (ver `buildTouch`); tocar elige. */
export function FarmCanvas(props: Props) {
  const { plan, interiors, view, night, focusId, focusPenId, reframe, turn, insets, labels, memory } = props;
  const still = useReducedMotion();
  const engine = useRef<Engine | null>(null);
  /** Sube cada vez que Android entrega un lienzo nuevo (primera vez y al volver a la pantalla). */
  const [context, setContext] = useState(0);
  const ready = context > 0;
  const size = useRef({ width: 1, height: 1 });
  const latest = useRef(props);
  useEffect(() => { latest.current = props; });

  /** [x, y, visible] por etiqueta, en el mismo orden que `labels`. */
  const spots = useSharedValue<number[]>([]);

  const onContextCreate = useCallback((gl: ExpoWebGLRenderingContext) => {
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: fakeCanvas(gl), context: gl as unknown as WebGL2RenderingContext, antialias: true });
      renderer.setPixelRatio(1);
      renderer.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight, false);
      renderer.debug.checkShaderErrors = false; // expo-gl no implementa los registros del compilador
      const camera = new THREE.PerspectiveCamera(FOV, gl.drawingBufferWidth / gl.drawingBufferHeight, 1, 3000);
      const old = engine.current;
      if (old?.world) {
        // El lienzo anterior ya no existe: soltar lo suyo no debe impedir armar el nuevo.
        try { old.world.dispose(); old.renderer.dispose(); } catch { /* contexto perdido */ }
      }
      engine.current = {
        gl, renderer, camera, scene: new THREE.Scene(), world: null, goal: null, glide: null, touched: 0,
        orbit: latest.current.memory.orbit ?? { target: new THREE.Vector3(), azimuth: ANGLES[0] + 0.6, polar: POLAR * 0.7, distance: 0 },
      };
      setContext((n) => n + 1);
    } catch {
      latest.current.onError();
    }
  }, []);

  // Armar la escena cuando cambian el plano, los animales o el modo oscuro.
  useEffect(() => {
    const e = engine.current;
    if (!ready || !e) return;
    const next = new FarmWorld(plan, interiors, { night, quality: 'low', shadows: false, still });
    if (e.world) {
      next.resumeFrom(e.world);
      e.scene.remove(e.world.root);
      e.world.dispose();
    }
    const span = Math.max(plan.width, plan.height, 30);
    e.scene.fog = new THREE.Fog(next.pal.fog, span * 2.6, span * 6 + 160);
    e.scene.add(next.root);
    e.world = next;
    next.setView(latest.current.view);
  }, [ready, context, plan, interiors, night, still]);

  useEffect(() => { engine.current?.world?.setView(view); }, [ready, context, view]);

  // Encuadre: solo al elegir otra cosa o pedirlo. Que lleguen datos nuevos no mueve la cámara.
  const frameKey = [focusId, focusPenId, reframe, insets.top, insets.bottom].join('|');
  useEffect(() => {
    const e = engine.current;
    if (!ready || !e?.world) return;
    if (memory.orbit && memory.frame === frameKey) return;
    memory.frame = frameKey;
    const { width, height } = size.current;
    const free = Math.max(0.35, 1 - (insets.top + insets.bottom) / height);
    const box = e.world.bounds(focusId, focusPenId);
    const options = (focusId ? ANGLES : ANGLES.slice(0, 2)).map((az) => frameBox(box, az, POLAR, FOV, width / (height * free), focusId ? 1 : 0.95));
    const best = options.sort((a, b) => a.distance - b.distance)[0];
    // El encuadre se calculó para la franja libre: se aleja y se corre para que caiga ahí.
    best.distance = Math.max(best.distance / free, focusPenId ? 11 : 0);
    const metersPerDp = (2 * best.distance * Math.tan((FOV * Math.PI) / 360)) / height;
    const shift = (((insets.top - insets.bottom) / 2) * metersPerDp) / Math.cos(best.polar);
    best.target.x -= Math.sin(best.azimuth) * shift;
    best.target.z -= Math.cos(best.azimuth) * shift;
    if (!e.orbit.distance) {
      e.orbit = still ? { ...best, target: best.target.clone() } : { ...best, target: best.target.clone(), azimuth: best.azimuth + 0.6, polar: best.polar * 0.7, distance: best.distance * 1.7 };
    }
    // Girar por el lado corto
    e.orbit.azimuth = best.azimuth + Math.atan2(Math.sin(e.orbit.azimuth - best.azimuth), Math.cos(e.orbit.azimuth - best.azimuth));
    e.goal = best;
    e.glide = null;
    memory.orbit = e.orbit;
  }, [ready, context, frameKey, focusId, focusPenId, insets.top, insets.bottom, still, memory]);

  const turned = useRef(turn);
  useEffect(() => {
    const e = engine.current;
    if (!e || turned.current === turn) return;
    turned.current = turn;
    const now = e.goal ?? e.orbit;
    e.glide = null;
    e.touched = performance.now();
    e.goal = { ...now, target: now.target.clone(), azimuth: now.azimuth + Math.PI / 2 };
  }, [turn]);

  // ── Bucle de dibujo: solo con la pantalla a la vista ──
  const loop = useCallback(() => {
    let frame = 0;
    let last = 0;
    /** Lo que tarda un cuadro en este celular: si es lento se piden menos, para no trabar los toques. */
    let cost = 0;
    let active = true;
    const v = new THREE.Vector3();
    const tick = (now: number) => {
      if (!active) return;
      frame = requestAnimationFrame(tick);
      const e = engine.current;
      if (!e?.world) return;
      const hurry = !!e.goal || e.world.busy || now - e.touched < 1200;
      if (last && now - last < Math.max(hurry ? 14 : 30, cost * 1.4)) return;
      const began = performance.now();
      // Esperar a que el cuadro anterior esté dibujado. Sin esto se acumulan y la granja va atrasada respecto al dedo.
      if (last) e.gl.flushEXP();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
      last = now;

      if (e.goal) {
        const k = 1 - Math.exp(-dt * 4.5);
        const o = e.orbit;
        o.target.lerp(e.goal.target, k);
        o.azimuth += (e.goal.azimuth - o.azimuth) * k;
        o.polar += (e.goal.polar - o.polar) * k;
        o.distance += (e.goal.distance - o.distance) * k;
        if (Math.abs(o.distance - e.goal.distance) < 0.05 && o.target.distanceTo(e.goal.target) < 0.05 && Math.abs(o.azimuth - e.goal.azimuth) < 0.004) e.goal = null;
      } else if (e.glide) {
        const { plan: p } = latest.current;
        const o = e.orbit;
        o.target.x = THREE.MathUtils.clamp(o.target.x + e.glide.x * dt, -p.width * 0.7, p.width * 0.7);
        o.target.z = THREE.MathUtils.clamp(o.target.z + e.glide.z * dt, -p.height * 0.7, p.height * 0.7);
        const k = Math.exp(-dt * 5);
        e.glide.x *= k;
        e.glide.z *= k;
        e.touched = now;
        if (Math.hypot(e.glide.x, e.glide.z) < o.distance * 0.01) e.glide = null;
      }
      // Si aparece un aviso y la vista cambia de alto, la imagen no se estira.
      const aspect = size.current.width / size.current.height;
      if (Math.abs(aspect - e.camera.aspect) > 0.001) { e.camera.aspect = aspect; e.camera.updateProjectionMatrix(); }
      orbitPosition(e.orbit, e.camera.position);
      e.camera.lookAt(e.orbit.target);
      e.camera.updateMatrixWorld();
      e.world.update(dt);
      e.renderer.render(e.scene, e.camera);
      e.gl.endFrameEXP();

      const { width, height } = size.current;
      const dpPerM = height / (2 * Math.tan((FOV * Math.PI) / 360));
      const out: number[] = [];
      for (const l of latest.current.labels) {
        const a = l.penId ? e.world.penAnchor(l.penId, v) : e.world.itemAnchor(l.itemId ?? '', v);
        const dist = a ? a.distanceTo(e.camera.position) : 1;
        const fits = !l.penId || l.pinned || (e.world.penSize(l.penId) * dpPerM) / dist > PEN_LABEL_DP;
        if (!a || !fits || a.project(e.camera).z > 1) out.push(0, 0, 0);
        else out.push(((a.x + 1) / 2) * width, ((1 - a.y) / 2) * height, 1);
      }
      spots.value = out;
      cost += (performance.now() - began - cost) * 0.2;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [spots]);

  const stop = useRef<(() => void) | null>(null);
  useFocusEffect(
    useCallback(() => {
      const play = () => { stop.current?.(); stop.current = loop(); };
      const pause = () => { stop.current?.(); stop.current = null; };
      play();
      const sub = AppState.addEventListener('change', (s) => (s === 'active' ? play() : pause()));
      return () => { sub.remove(); pause(); };
    }, [loop]),
  );

  useEffect(
    () => () => {
      // Solo se suelta la granja: si React vuelve a montar la pantalla, el lienzo sigue vivo y se arma otra vez.
      const e = engine.current;
      if (!e?.world) return;
      e.scene.remove(e.world.root);
      e.world.dispose();
      e.world = null;
    },
    [],
  );

  // Las refs solo se leen dentro de los gestos, nunca al dibujar.
  // eslint-disable-next-line react-hooks/refs
  const touch = useMemo(() => buildTouch(engine, latest, size, spots), [spots]);

  const onLayout = (ev: LayoutChangeEvent) => {
    const { width, height } = ev.nativeEvent.layout;
    size.current = { width, height };
  };

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <View {...touch} style={StyleSheet.absoluteFill} collapsable={false} accessibilityLabel="Vista 3D de la granja">
        <GLView pointerEvents="none" style={styles.gl} onContextCreate={onContextCreate} />
      </View>
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
        {labels.map((l, i) => (
          <FloatingLabel key={l.key} index={i} spots={spots} top={l.pinned}>{l.node}</FloatingLabel>
        ))}
      </View>
    </View>
  );
}

function FloatingLabel({ index, spots, top, children }: { index: number; spots: SharedValue<number[]>; top?: boolean; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const x = spots.value[index * 3] ?? 0;
    const y = spots.value[index * 3 + 1] ?? 0;
    const on = spots.value[index * 3 + 2] === 1;
    return {
      opacity: on ? 1 : 0,
      transform: [{ translateX: (on ? x : -999) - LABEL_W / 2 }, { translateY: y - LABEL_H }],
    };
  });
  return (
    <Animated.View style={[styles.label, top && { zIndex: 5 }, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  gl: { position: 'absolute', left: 0, top: 0, width: `${100 / SHRINK}%`, height: `${100 / SHRINK}%`, transform: [{ scale: SHRINK }], transformOrigin: 'top left' },
  label: { position: 'absolute', left: 0, top: 0, width: LABEL_W, height: LABEL_H, alignItems: 'center', justifyContent: 'flex-end' },
});
