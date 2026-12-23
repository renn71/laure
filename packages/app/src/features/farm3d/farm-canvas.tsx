import { FarmWorld, frameBox, orbitPosition, type Orbit, type Pick, type WorldView } from '@greeet/shared/scene3d';
import type { ExpandedBarn, SitePlan } from '@greeet/shared/site-plan';
import { useFocusEffect } from 'expo-router';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AppState, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import * as THREE from 'three';

const FOV = 40;
const POLAR = (52 * Math.PI) / 180;
const MAX_POLAR = (70 * Math.PI) / 180;
/** Ángulos desde los que se ven los portones y la cara de los animales; se usa el que mejor llena la pantalla. */
const ANGLES = [Math.PI / 5, Math.PI / 2.5, Math.PI / 2.1];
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

/** Punto del piso bajo un punto de la pantalla (null si apunta al cielo). */
function groundAt(e: Engine, x: number, y: number, size: Size): THREE.Vector3 | null {
  orbitPosition(e.orbit, e.camera.position);
  e.camera.lookAt(e.orbit.target);
  e.camera.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), e.camera);
  return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
}

function buildGestures(engine: RefObject<Engine | null>, latest: RefObject<Props>, size: RefObject<Size>, spots: SharedValue<number[]>) {
  /** Dedos del último evento y si en este toque hubo dos: al soltar uno, el otro no debe girar la granja. */
  let fingers = 0;
  let multi = false;
  let multiAt = 0;
  const limit = (o: Orbit) => {
    const p = latest.current.plan;
    o.target.x = THREE.MathUtils.clamp(o.target.x, -p.width * 0.7, p.width * 0.7);
    o.target.z = THREE.MathUtils.clamp(o.target.z, -p.height * 0.7, p.height * 0.7);
  };
  const touch = () => {
    const e = engine.current;
    if (e) { e.goal = null; e.touched = performance.now(); }
    return e;
  };
  /** Acerca hacia donde están los dedos, como un mapa. */
  const zoomBy = (k: number, x: number, y: number) => {
    const e = touch();
    if (!e || !Number.isFinite(k) || k <= 0) return;
    const p = latest.current.plan;
    const before = groundAt(e, x, y, size.current);
    e.orbit.distance = THREE.MathUtils.clamp(e.orbit.distance / k, 5, Math.max(p.width, p.height, 30) * 4);
    const after = before && groundAt(e, x, y, size.current);
    if (before && after && before.distanceTo(after) < e.orbit.distance) {
      e.orbit.target.x += before.x - after.x;
      e.orbit.target.z += before.z - after.z;
      limit(e.orbit);
    }
  };
  const pan = Gesture.Pan()
    .runOnJS(true)
    .minDistance(6)
    .averageTouches(true)
    .onBegin(() => { fingers = 0; multi = false; })
    .onChange((g) => {
      const e = touch();
      if (!e) return;
      const o = e.orbit;
      const changed = fingers !== g.numberOfPointers;
      fingers = g.numberOfPointers;
      if (fingers >= 2) { multi = true; multiAt = performance.now(); }
      if (changed) return; // al poner o quitar un dedo el punto medio salta: ese cuadro no cuenta
      if (g.numberOfPointers >= 2) {
        const m = (2 * o.distance * Math.tan((FOV * Math.PI) / 360)) / size.current.height;
        const s = Math.sin(o.azimuth);
        const c = Math.cos(o.azimuth);
        o.target.x -= (g.changeX * c + g.changeY * s) * m;
        o.target.z -= (-g.changeX * s + g.changeY * c) * m;
        limit(o);
      } else if (!multi) {
        o.azimuth -= g.changeX * 0.007;
        o.polar = THREE.MathUtils.clamp(o.polar - g.changeY * 0.005, 0.05, MAX_POLAR);
      }
    });
  let lastScale = 1;
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onStart(() => { lastScale = 1; })
    .onUpdate((g) => { multiAt = performance.now(); zoomBy(g.scale / lastScale, g.focalX, g.focalY); lastScale = g.scale; });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .maxDistance(12)
    .maxDuration(300)
    .onEnd((g, ok) => {
      const e = engine.current;
      if (!ok || !e?.world || performance.now() - multiAt < 400) return; // soltar un pellizco no es tocar
      // Primero las etiquetas de los galpones, que flotan por encima de la escena.
      const s = spots.value;
      const tag = latest.current.labels.findIndex((l, i) => l.itemId && l.tap && s[i * 3 + 2] === 1 && Math.abs(g.x - s[i * 3]) < 54 && g.y > s[i * 3 + 1] - 46 && g.y < s[i * 3 + 1] + 6);
      if (tag >= 0) return latest.current.onPick({ itemId: latest.current.labels[tag].itemId!, penId: null });
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((g.x / size.current.width) * 2 - 1, 1 - (g.y / size.current.height) * 2), e.camera);
      latest.current.onPick(e.world.pick(ray.ray));
    });
  return Gesture.Race(tap, Gesture.Simultaneous(pan, pinch));
}

/** Lienzo 3D con gestos: arrastrar gira, pellizcar acerca, dos dedos mueven, tocar elige. */
export function FarmCanvas(props: Props) {
  const { plan, interiors, view, night, focusId, focusPenId, reframe, insets, labels, memory } = props;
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
        gl, renderer, camera, scene: new THREE.Scene(), world: null, goal: null, touched: 0,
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
    memory.orbit = e.orbit;
  }, [ready, context, frameKey, focusId, focusPenId, insets.top, insets.bottom, still, memory]);

  // ── Bucle de dibujo: solo con la pantalla a la vista ──
  const loop = useCallback(() => {
    let frame = 0;
    let last = 0;
    let active = true;
    const v = new THREE.Vector3();
    const tick = (now: number) => {
      if (!active) return;
      frame = requestAnimationFrame(tick);
      const e = engine.current;
      if (!e?.world) return;
      const hurry = !!e.goal || e.world.busy || now - e.touched < 1200;
      if (last && now - last < (hurry ? 14 : 30)) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
      last = now;

      if (e.goal) {
        const k = 1 - Math.exp(-dt * 4.5);
        const o = e.orbit;
        o.target.lerp(e.goal.target, k);
        o.azimuth += (e.goal.azimuth - o.azimuth) * k;
        o.polar += (e.goal.polar - o.polar) * k;
        o.distance += (e.goal.distance - o.distance) * k;
        if (Math.abs(o.distance - e.goal.distance) < 0.05 && o.target.distanceTo(e.goal.target) < 0.05) e.goal = null;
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
  const gestures = useMemo(() => buildGestures(engine, latest, size, spots), [spots]);

  const onLayout = (ev: LayoutChangeEvent) => {
    const { width, height } = ev.nativeEvent.layout;
    size.current = { width, height };
  };

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <GestureDetector gesture={gestures}>
        <View style={StyleSheet.absoluteFill} collapsable={false} accessibilityLabel="Vista 3D de la granja">
          <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
        </View>
      </GestureDetector>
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
  label: { position: 'absolute', left: 0, top: 0, width: LABEL_W, height: LABEL_H, alignItems: 'center', justifyContent: 'flex-end' },
});
