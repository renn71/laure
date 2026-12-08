"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/* Escena isométrica de una granja hecha con CSS 3D (sin WebGL).
   Ejes: x → derecha, y → abajo (profundidad), z → altura. Unidades en px de la escena. */

const SCENE = 560;

type Faces = { top: string; front: string; side: string };

function Box({
  x, y, z = 0, w, d, h, c, className, style, children, topStyle,
}: {
  x: number; y: number; z?: number; w: number; d: number; h: number;
  c: Faces;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  topStyle?: CSSProperties;
}) {
  return (
    <div
      className={className}
      style={{ position: "absolute", left: x, top: y, width: w, height: d, transform: `translateZ(${z}px)`, ...style }}
    >
      {/* top */}
      <div className="lp-face" style={{ inset: 0, background: c.top, transform: `translateZ(${h}px)`, ...topStyle }}>
        {children}
      </div>
      {/* front (+y) */}
      <div className="lp-face" style={{ left: 0, top: d - h, width: w, height: h, background: c.front, transformOrigin: "bottom", transform: "rotateX(-90deg)" }} />
      {/* back (−y) */}
      <div className="lp-face" style={{ left: 0, top: 0, width: w, height: h, background: c.side, transformOrigin: "top", transform: "rotateX(90deg)" }} />
      {/* left (−x) */}
      <div className="lp-face" style={{ left: 0, top: 0, width: h, height: d, background: c.side, transformOrigin: "left", transform: "rotateY(-90deg)" }} />
      {/* right (+x) */}
      <div className="lp-face" style={{ left: w - h, top: 0, width: h, height: d, background: c.front, transformOrigin: "right", transform: "rotateY(90deg)" }} />
    </div>
  );
}

/** Galpón con techo a dos aguas; la cumbrera corre a lo largo de x. */
function Barn({
  x, y, w, d, h, roof, wall, label, delay = 0,
}: {
  x: number; y: number; w: number; d: number; h: number; roof: [string, string]; wall: Faces; label?: string; delay?: number;
}) {
  const r = d * 0.38; // altura de la cumbrera sobre el muro
  const half = d / 2;
  const slope = Math.sqrt(half * half + r * r);
  const ang = (Math.atan2(r, half) * 180) / Math.PI;
  const F = h + r;
  const pct = (v: number, t: number) => `${(v / t) * 100}%`;
  return (
    <div className="lp-drop" style={{ position: "absolute", inset: 0, ["--d" as string]: `${delay}ms` }}>
      <Box x={x} y={y} w={w} d={d} h={h} c={wall}>
        {null}
      </Box>
      {/* frontones (gables) */}
      <div style={{ position: "absolute", left: x, top: y, width: w, height: d }}>
        <div
          className="lp-face"
          style={{
            left: 0, top: 0, width: F, height: d, background: wall.side, transformOrigin: "left", transform: "rotateY(-90deg)",
            clipPath: `polygon(0 0, ${pct(h, F)} 0, 100% 50%, ${pct(h, F)} 100%, 0 100%)`,
          }}
        />
        <div
          className="lp-face"
          style={{
            left: w - F, top: 0, width: F, height: d, background: wall.front, transformOrigin: "right", transform: "rotateY(90deg)",
            clipPath: `polygon(100% 0, ${pct(r, F)} 0, 0 50%, ${pct(r, F)} 100%, 100% 100%)`,
          }}
        />
        {/* puerta en el frente */}
        <div
          className="lp-face"
          style={{
            left: w / 2 - 14, top: d - 30, width: 28, height: 30, background: "rgb(0 0 0 / 0.35)", borderRadius: "4px 4px 0 0",
            transformOrigin: "bottom", transform: "translateY(0.5px) rotateX(-90deg) translateZ(0.6px)",
          }}
        />
        {/* techo */}
        <div style={{ position: "absolute", inset: 0, transform: `translateZ(${h}px)` }}>
          <div
            className="lp-face"
            style={{
              left: -6, top: 0, width: w + 12, height: slope + 4, background: roof[1], transformOrigin: "top", transform: `translateY(-4px) rotateX(${ang}deg)`,
              backgroundImage: "repeating-linear-gradient(90deg, rgb(255 255 255 / 0.08) 0 2px, transparent 2px 14px)",
            }}
          />
          <div
            className="lp-face"
            style={{
              left: -6, top: d - slope - 4, width: w + 12, height: slope + 4, background: roof[0], transformOrigin: "bottom", transform: `translateY(4px) rotateX(${-ang}deg)`,
              backgroundImage: "repeating-linear-gradient(90deg, rgb(255 255 255 / 0.1) 0 2px, transparent 2px 14px)",
            }}
          />
        </div>
      </div>
      {label && (
        <div
          style={{ position: "absolute", left: x + w / 2 - 60, top: y + d / 2 - 12, width: 120, transform: `translateZ(${F + 30}px) rotateZ(40deg) rotateX(-58deg)` }}
          className="flex justify-center"
        >
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#0b231a] shadow-lg whitespace-nowrap">{label}</span>
        </div>
      )}
    </div>
  );
}

function Pig({ x, y, anim, rot = 0 }: { x: number; y: number; anim: string; rot?: number }) {
  const body: Faces = { top: "#ffc2b4", front: "#f4a493", side: "#e48f7d" };
  return (
    <div className={anim} style={{ position: "absolute", left: x, top: y }}>
      <div style={{ position: "absolute", transform: `rotateZ(${rot}deg)` }}>
        <div className="lp-bob">
          <Box x={0} y={0} z={2} w={20} d={12} h={11} c={body} />
          <Box x={19} y={2.5} z={5} w={5} d={7} h={5} c={{ top: "#ff9c88", front: "#f08470", side: "#e07360" }} />
          {/* patas */}
          <Box x={2} y={1} w={3} d={3} h={2} c={body} />
          <Box x={15} y={8} w={3} d={3} h={2} c={body} />
        </div>
      </div>
    </div>
  );
}

function Tree({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  const leaf: Faces = { top: "#5fd38d", front: "#2fa866", side: "#1f8a51" };
  const leaf2: Faces = { top: "#9be07a", front: "#5bb957", side: "#459b44" };
  return (
    <div className="lp-drop" style={{ position: "absolute", inset: 0, ["--d" as string]: `${delay}ms` }}>
      <Box x={x + 10 * s} y={y + 10 * s} w={7 * s} d={7 * s} h={16 * s} c={{ top: "#8a5a3b", front: "#6e4630", side: "#5a3826" }} />
      <Box x={x} y={y} z={14 * s} w={27 * s} d={27 * s} h={22 * s} c={leaf} />
      <Box x={x + 6 * s} y={y + 6 * s} z={36 * s} w={15 * s} d={15 * s} h={12 * s} c={leaf2} />
    </div>
  );
}

function Pen({ x, y, w, d, floor, children, delay = 0 }: { x: number; y: number; w: number; d: number; floor: string; children?: ReactNode; delay?: number }) {
  const fence: Faces = { top: "#f3ead6", front: "#d8c9a8", side: "#bfae8b" };
  return (
    <div className="lp-drop" style={{ position: "absolute", inset: 0, ["--d" as string]: `${delay}ms` }}>
      <div className="lp-face" style={{ left: x, top: y, width: w, height: d, background: floor, transform: "translateZ(0.5px)", borderRadius: 3 }} />
      <Box x={x} y={y} w={w} d={3} h={9} c={fence} />
      <Box x={x} y={y + d - 3} w={w} d={3} h={9} c={fence} />
      <Box x={x} y={y} w={3} d={d} h={9} c={fence} />
      <Box x={x + w - 3} y={y} w={3} d={d} h={9} c={fence} />
      {children}
    </div>
  );
}

export function Farm3D({ className }: { className?: string }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  // Inclinación que sigue al cursor, suavizada con lerp.
  useEffect(() => {
    const host = hostRef.current;
    const scene = sceneRef.current;
    if (!host || !scene) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const tick = (t: number) => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      const sway = Math.sin((t - t0) / 2600) * 4;
      scene.style.transform = `rotateX(${58 - cy * 6}deg) rotateZ(${-40 + cx * 12 + sway}deg)`;
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  const wallA: Faces = { top: "#fff", front: "#f6f1e4", side: "#d9d1bd" };
  const wallB: Faces = { top: "#fff", front: "#eaf3ec", side: "#c4d6c8" };

  return (
    <div ref={hostRef} className={className} style={{ perspective: 1800 }}>
      <div className="lp-island" style={{ width: SCENE, height: SCENE, position: "relative", transformStyle: "preserve-3d" }}>
        <div
          ref={sceneRef}
          className="lp-3d"
          style={{ position: "absolute", inset: 0, transform: "rotateX(58deg) rotateZ(-40deg)" }}
        >
          {/* isla de tierra */}
          <Box
            x={20} y={20} z={-40} w={520} d={520} h={40}
            c={{ top: "#7fd27a", front: "#8b6a4a", side: "#6f5238" }}
            topStyle={{
              backgroundImage:
                "radial-gradient(circle at 30% 30%, #93dd84 0, transparent 40%), radial-gradient(circle at 75% 70%, #6cc46b 0, transparent 45%)",
              borderRadius: 2,
            }}
          />
          {/* camino */}
          <div className="lp-face" style={{ left: 250, top: 20, width: 46, height: 520, background: "#e9d9b4", transform: "translateZ(0.3px)" }} />
          <div className="lp-face" style={{ left: 20, top: 300, width: 520, height: 38, background: "#e9d9b4", transform: "translateZ(0.4px)" }} />

          {/* galpones */}
          <Barn x={60} y={60} w={170} d={84} h={46} roof={["#1fbf74", "#178f57"]} wall={wallA} label="Maternidad · 24 madres" delay={200} />
          <Barn x={60} y={180} w={170} d={84} h={40} roof={["#2b8a63", "#1d6a4b"]} wall={wallB} delay={320} />
          <Barn x={320} y={60} w={190} d={90} h={50} roof={["#ff8f7a", "#e2705c"]} wall={wallA} label="Engorde · Lote L-08" delay={440} />

          {/* silos */}
          <div className="lp-drop" style={{ position: "absolute", inset: 0, ["--d" as string]: "560ms" }}>
            <Box x={330} y={190} w={34} d={34} h={96} c={{ top: "#e6eef0", front: "#c9d6da", side: "#a7b8bd" }} />
            <Box x={336} y={196} z={96} w={22} d={22} h={14} c={{ top: "#b9f04f", front: "#97cd35", side: "#7fb126" }} />
            <Box x={374} y={190} w={34} d={34} h={76} c={{ top: "#e6eef0", front: "#c9d6da", side: "#a7b8bd" }} />
            <Box x={380} y={196} z={76} w={22} d={22} h={14} c={{ top: "#b9f04f", front: "#97cd35", side: "#7fb126" }} />
          </div>

          {/* corrales exteriores con estado de ocupación */}
          <Pen x={320} y={360} w={96} d={70} floor="#d9b98d" delay={680}>
            <Pig x={340} y={378} anim="lp-wander-a" />
            <Pig x={380} y={400} anim="lp-wander-b" rot={160} />
          </Pen>
          <Pen x={430} y={360} w={90} d={70} floor="#cfe7c7" delay={760}>
            <Pig x={450} y={385} anim="lp-wander-c" rot={30} />
          </Pen>
          <Pen x={320} y={445} w={96} d={70} floor="#d9b98d" delay={840}>
            <Pig x={350} y={465} anim="lp-wander-b" rot={-20} />
            <Pig x={335} y={480} anim="lp-wander-c" />
          </Pen>
          <Pen x={430} y={445} w={90} d={70} floor="#bfe4ef" delay={920} />

          {/* árboles */}
          <Tree x={60} y={370} delay={900} />
          <Tree x={130} y={430} s={0.8} delay={980} />
          <Tree x={190} y={360} s={0.65} delay={1040} />
          <Tree x={70} y={470} s={0.7} delay={1100} />
          <Tree x={470} y={250} s={0.7} delay={1160} />

          {/* tanque de agua */}
          <div className="lp-drop" style={{ position: "absolute", inset: 0, ["--d" as string]: "1200ms" }}>
            <Box x={190} y={470} w={6} d={6} h={40} c={{ top: "#9aa", front: "#788", side: "#566" }} />
            <Box x={210} y={470} w={6} d={6} h={40} c={{ top: "#9aa", front: "#788", side: "#566" }} />
            <Box x={186} y={466} z={40} w={34} d={14} h={22} c={{ top: "#7cc7e8", front: "#5aaed3", side: "#3f93b8" }} />
          </div>
        </div>
      </div>
    </div>
  );
}
