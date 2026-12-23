"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowRight, Baby, Bell, BellRing, Boxes, Building2, CalendarCheck, CalendarHeart, Check, ChevronDown,
  CloudOff, DoorOpen, Grid3x3, HeartPulse, LayoutDashboard, MapPin, MessageCircle, Monitor, PiggyBank,
  RefreshCw, Rocket, Scale, ShieldCheck, ShoppingCart, Smartphone, Sprout, Stethoscope, Syringe, Truck,
  Video, Warehouse, Wheat,
} from "lucide-react";

import { Logo, LogoMark } from "@/components/brand/logo";

import { DemoDialog } from "./landing/demo-dialog";
import { Farm3D } from "./landing/farm-3d";
import { useCountUp, useInView, useScrollProgress } from "./landing/hooks";
import { LoginDialog } from "./landing/login-dialog";
import { PhonePreview, WebPreview } from "./landing/previews";
import "./landing/landing.css";

/* ─── Contenido ─────────────────────────────────────────────── */

const SALES_WHATSAPP = "59167749450";
const WHATSAPP_URL = `https://wa.me/${SALES_WHATSAPP}?text=${encodeURIComponent("Hola, quiero saber más sobre Dehesa para mi granja.")}`;

const ROTATING = ["bajo control.", "en tu celular.", "sin cuadernos.", "al día."];

const MODULES = [
  "Reproducción", "Partos y destetes", "Lotes", "Sanidad", "Alimentación", "Almacenes",
  "Ventas", "Cobranzas", "Finanzas", "Tareas", "Mapa 3D", "Reportes",
];

const FLOW = [
  { icon: HeartPulse, name: "Servicio", meta: "Día 0" },
  { icon: CalendarHeart, name: "Gestación", meta: "114 días" },
  { icon: Baby, name: "Parto", meta: "Camada registrada" },
  { icon: Sprout, name: "Lactancia", meta: "21–28 días" },
  { icon: DoorOpen, name: "Destete", meta: "Nace el lote" },
  { icon: Scale, name: "Recría", meta: "Pesajes" },
  { icon: Wheat, name: "Engorde", meta: "Conversión" },
  { icon: Truck, name: "Venta", meta: "Despacho y cobro" },
];

const LEVELS = [
  { icon: Building2, name: "Granja", desc: "Cada granja con sus usuarios, roles y configuración. Multi-granja desde una sola cuenta." },
  { icon: Warehouse, name: "Galpón", desc: "La estructura física: capacidad, estado y ubicación de cada galpón." },
  { icon: MapPin, name: "Ambiente", desc: "Maternidad, recría, engorde, cuarentena. Las alertas se adaptan al uso." },
  { icon: Grid3x3, name: "Jaula", desc: "La unidad mínima, con su animal o lote y el historial completo de ocupación." },
];

const DEMO_STEPS = [
  { icon: CalendarCheck, title: "Pides tu demo", desc: "Completas el formulario en un minuto. Te escribimos para coordinar día y hora." },
  { icon: Video, title: "Te lo mostramos", desc: "Recorremos el sistema con el flujo de tu granja: tus galpones, tus fases, tus ventas." },
  { icon: Rocket, title: "Empiezas a usarlo", desc: "Configuramos tu granja y tu equipo arranca con la app en el galpón." },
];

const FAQ = [
  {
    q: "¿Qué es Dehesa?",
    a: "Es un sistema para administrar granjas porcinas: reproducción, partos, destetes, lotes, sanidad, alimento, almacenes, ventas y finanzas. Tiene un panel web para la oficina y una app para el personal del galpón.",
  },
  {
    q: "¿Necesito instalar algo o comprar equipos?",
    a: "No. El panel funciona desde el navegador de cualquier computadora y la app se instala en celulares Android o iPhone. No necesitas servidores ni equipos especiales.",
  },
  {
    q: "¿Funciona si en el galpón no hay señal?",
    a: "Sí. La app guarda los registros en el teléfono cuando no hay conexión y los sincroniza sola en cuanto vuelve la señal.",
  },
  {
    q: "¿Sirve para una granja pequeña?",
    a: "Sí. Dehesa se adapta a tu estructura: puedes empezar con pocas madres y un galpón, y crecer agregando galpones, usuarios o más granjas.",
  },
  {
    q: "¿Cuánto cuesta?",
    a: "Trabajamos con planes mensuales o anuales según el tamaño de tu granja y los módulos que necesites. En la demo te recomendamos el plan que te conviene.",
  },
  {
    q: "¿Mi personal puede usarlo aunque no sepa mucho de tecnología?",
    a: "Sí. La app está pensada para el trabajo en campo: botones grandes, pocos pasos y tareas del día claras. Cada persona ve solo lo que le corresponde según su rol.",
  },
  {
    q: "¿Puedo manejar varias granjas?",
    a: "Sí. Desde una misma cuenta puedes cambiar entre granjas; cada una tiene su infraestructura, su personal y sus reportes por separado.",
  },
  {
    q: "¿Mis datos están seguros?",
    a: "Cada granja solo ve su propia información y el acceso se controla con usuarios, roles y permisos. Todo registro queda con fecha, hora y responsable.",
  },
  {
    q: "¿Cómo es la demo?",
    a: "Es una reunión corta, por videollamada o presencial, donde te mostramos el sistema funcionando con el flujo de tu granja y resolvemos tus dudas. No tiene costo ni compromiso.",
  },
];

/* ─── Piezas ────────────────────────────────────────────────── */

function Reveal({ children, delay = 0, className = "", as: Tag = "div" }: { children: ReactNode; delay?: number; className?: string; as?: "div" | "li" }) {
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <Tag
      ref={ref as never}
      className={`lp-reveal ${inView ? "is-in" : ""} ${className}`}
      style={{ ["--d" as string]: `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return (
    <p
      className={`mb-5 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium ${
        light ? "bg-white/15 text-white" : "bg-[#dfe7f8] text-[#1d3f94]"
      }`}
    >
      {children}
    </p>
  );
}

function DemoButton({ onClick, className = "", children = "Solicitar demo" }: { onClick: () => void; className?: string; children?: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`lp-shine group inline-flex items-center justify-center gap-2 rounded-xl bg-[#1d3f94] font-semibold text-white transition-all hover:bg-[#152f70] hover:shadow-[0_16px_36px_-14px_rgb(29_63_148/0.7)] active:scale-[0.98] ${className}`}
    >
      {children}
      <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-1" />
    </button>
  );
}

function Rotator() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % ROTATING.length), 2600);
    return () => clearInterval(id);
  }, []);
  const prev = (i - 1 + ROTATING.length) % ROTATING.length;
  return (
    <span className="lp-rotator">
      {ROTATING.map((w, k) => (
        <span key={w} data-state={k === i ? "in" : k === prev ? "out" : "idle"} className="whitespace-nowrap pr-2 text-[#2a57c4]">
          {w}
        </span>
      ))}
    </span>
  );
}

function SplitWords({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <>
      {text.split(" ").map((w, k) => (
        <span key={k} className="lp-word">
          <span style={{ ["--d" as string]: `${delay + k * 90}ms` } as CSSProperties}>{w}&nbsp;</span>
        </span>
      ))}
    </>
  );
}

/** Tarjeta del bento con un halo suave que sigue al cursor. */
function BentoCard({ className = "", children, delay = 0 }: { className?: string; children: ReactNode; delay?: number }) {
  return (
    <Reveal delay={delay} className={className}>
      <div
        className="lp-spot group flex h-full flex-col overflow-hidden rounded-[28px] border border-[#dfe3ed] p-6 transition-shadow duration-500 hover:shadow-[0_30px_70px_-40px_rgb(18_38_79/0.35)]"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
          e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
        }}
      >
        {children}
      </div>
    </Reveal>
  );
}

function CardHead({ icon: Icon, title, desc }: { icon: React.ComponentType<{ className?: string }>; title: string; desc: string }) {
  return (
    <div>
      <span className="mb-4 grid size-11 place-items-center rounded-2xl bg-[#dfe7f8] text-[#1d3f94] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
        <Icon className="size-5" />
      </span>
      <h3 className="font-brand text-xl font-semibold tracking-[-0.02em]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-[#5a6480]">{desc}</p>
    </div>
  );
}

function AlertStack() {
  const items = [
    { icon: CalendarHeart, t: "Parto esperado · Madre 07", s: "Hoy · Maternidad", c: "#f0583a" },
    { icon: Syringe, t: "Vacuna pendiente · L-10", s: "Mañana · 51 cerdos", c: "#2a57c4" },
    { icon: DoorOpen, t: "Destete listo · Madre 12", s: "Día 24 de lactancia", c: "#3f6fb5" },
    { icon: Wheat, t: "Stock bajo · Iniciador", s: "Quedan 4 días", c: "#c79a1e" },
  ];
  const [k, setK] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setK((n) => n + 1), 2200);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="relative mt-6 h-[150px]">
      {[0, 1, 2].map((slot) => {
        const it = items[(k + slot) % items.length];
        return (
          <div
            key={`${k + slot}`}
            className="absolute inset-x-0 flex items-center gap-3 rounded-2xl border border-[#dfe3ed] bg-white px-3.5 py-3 shadow-sm transition-all duration-700"
            style={{
              top: slot * 18,
              transform: `scale(${1 - slot * 0.05})`,
              zIndex: 3 - slot,
              opacity: 1 - slot * 0.25,
              animation: slot === 0 ? "lp-pop .6s cubic-bezier(.3,1.4,.5,1) both" : undefined,
            }}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ background: `${it.c}22`, color: it.c }}>
              <it.icon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">{it.t}</p>
              <p className="text-[11px] text-[#5a6480]">{it.s}</p>
            </div>
            <BellRing className="ml-auto size-3.5 text-[#5a6480]" />
          </div>
        );
      })}
    </div>
  );
}

function GestationRing() {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const day = Math.round(useCountUp(87, inView, 1800));
  const C = 2 * Math.PI * 52;
  return (
    <div ref={ref} className="mt-8 grid items-center gap-8 sm:grid-cols-[auto_1fr]">
      <div className="relative mx-auto size-40">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90">
          <circle cx="60" cy="60" r="52" fill="none" stroke="#eef3fd" strokeWidth="10" />
          <circle
            cx="60" cy="60" r="52" fill="none" stroke="#2a57c4" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - day / 114)}
          />
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <p className="font-brand text-4xl font-semibold tracking-tight">{day}</p>
          <p className="text-[11px] text-[#5a6480]">de 114 días</p>
        </div>
      </div>
      <div className="space-y-2.5">
        {[
          { t: "Servicio · Verraco V-03", d: "28 jul", done: true },
          { t: "Confirmación de preñez", d: "18 ago", done: true },
          { t: "Traslado a maternidad", d: "13 nov", done: false },
          { t: "Parto estimado", d: "18 nov", done: false, hot: true },
        ].map((e) => (
          <div key={e.t} className="flex items-center gap-3 rounded-xl bg-[#f6f8fc] px-3 py-2.5">
            <span className={`grid size-5 place-items-center rounded-full ${e.done ? "bg-[#2a57c4] text-white" : e.hot ? "bg-[#f0583a]/20 ring-2 ring-[#f0583a]" : "bg-black/5"}`}>
              {e.done && <Check className="size-3" />}
            </span>
            <span className="text-[13px] font-medium">{e.t}</span>
            <span className="ml-auto text-[12px] tabular-nums text-[#5a6480]">{e.d}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function OfflineSync() {
  const [online, setOnline] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setOnline((v) => !v), 2800);
    return () => clearInterval(id);
  }, []);
  return (
    <div className={`mt-6 flex items-center gap-3 rounded-2xl px-4 py-3 transition-colors duration-700 ${online ? "bg-[#dfe7f8]" : "bg-[#fbefd2]"}`}>
      {online ? (
        <RefreshCw className="size-4 animate-spin text-[#1d3f94] [animation-duration:1.4s]" />
      ) : (
        <CloudOff className="size-4 text-[#8a5a00]" />
      )}
      <div>
        <p className={`text-[13px] font-semibold ${online ? "text-[#1d3f94]" : "text-[#8a5a00]"}`}>
          {online ? "Señal recuperada · sincronizando" : "Sin señal en el galpón"}
        </p>
        <p className="text-[11px] text-[#5a6480]">{online ? "5 registros enviados al servidor" : "5 registros guardados en el teléfono"}</p>
      </div>
    </div>
  );
}

function StockBars() {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  return (
    <div ref={ref} className="mt-6 space-y-3">
      {[
        { n: "Almacén central · Iniciador", v: 72, c: "#2a57c4" },
        { n: "Galpón Norte · Gestación", v: 46, c: "#7fae6a" },
        { n: "Botiquín · Vacunas", v: 18, c: "#f0583a" },
      ].map((s, i) => (
        <div key={s.n}>
          <div className="mb-1 flex justify-between text-[12px]">
            <span className="font-medium">{s.n}</span>
            <span className="tabular-nums text-[#5a6480]">{s.v}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#eef3fd]">
            <div
              className="h-full rounded-full transition-[width] duration-[1400ms] ease-out"
              style={{ width: inView ? `${s.v}%` : "0%", background: s.c, transitionDelay: `${i * 150}ms` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function SalesSpark() {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  return (
    <div ref={ref} className={`mt-6 ${inView ? "is-in" : ""}`}>
      <div className="flex items-baseline gap-2">
        <span className="font-brand text-3xl font-semibold tracking-tight">Bs 184.200</span>
        <span className="text-xs font-medium text-[#2a57c4]">+18% mes</span>
      </div>
      <svg viewBox="0 0 300 80" className="mt-3 h-20 w-full overflow-visible">
        <path d="M0 62 L30 58 L60 64 L90 46 L120 50 L150 34 L180 40 L210 24 L240 30 L270 14 L300 8 L300 80 L0 80Z" fill="#dfe7f8" className={`transition-opacity duration-1000 ${inView ? "opacity-70" : "opacity-0"}`} />
        <path className="lp-draw" d="M0 62 L30 58 L60 64 L90 46 L120 50 L150 34 L180 40 L210 24 L240 30 L270 14 L300 8" fill="none" stroke="#2a57c4" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function Stat({ to, suffix = "", label }: { to: number; suffix?: string; label: string }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.5);
  const v = useCountUp(to, inView);
  return (
    <div ref={ref} className="border-t border-[#12264f]/10 pt-6">
      <p className="font-brand text-5xl font-semibold tracking-[-0.04em] md:text-6xl">
        {v.toFixed(0)}
        <span className="text-[#2a57c4]">{suffix}</span>
      </p>
      <p className="mt-2 max-w-[16rem] text-sm text-[#5a6480]">{label}</p>
    </div>
  );
}

/** Capas de la estructura física, en 3D explotado. */
function InfraLayers({ active, onHover }: { active: number; onHover: (i: number) => void }) {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  const gap = inView ? 70 : 6;
  return (
    <div ref={ref} className="relative grid h-[460px] place-items-center sm:h-[520px]" style={{ perspective: 1600 }}>
      <div className="lp-3d relative size-[300px] sm:size-[340px]" style={{ transform: "rotateX(60deg) rotateZ(-42deg) translateZ(-90px)" }}>
        {LEVELS.map((lv, i) => {
          const on = active === i;
          return (
            <div
              key={lv.name}
              onMouseEnter={() => onHover(i)}
              className="absolute inset-0 cursor-pointer rounded-[28px] border transition-all duration-700"
              style={{
                transform: `translateZ(${i * gap}px) ${on ? "translateZ(16px)" : ""}`,
                transitionDelay: inView ? `${i * 90}ms` : "0ms",
                background: on ? "rgb(29 63 148 / 0.95)" : i === 0 ? "#c6d5f4" : "rgb(255 255 255 / 0.85)",
                borderColor: on ? "#1d3f94" : "rgb(18 38 79 / 0.12)",
                boxShadow: on ? "0 30px 60px -20px rgb(29 63 148 / 0.55)" : "0 20px 40px -24px rgb(18 38 79 / 0.35)",
              }}
            >
              <LayerArt level={i} on={on} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LayerArt({ level, on }: { level: number; on: boolean }) {
  const ink = on ? "#f6f8fc" : "#1d3f94";
  const soft = on ? "rgb(246 248 252 / 0.25)" : "rgb(29 63 148 / 0.12)";
  if (level === 0)
    return (
      <div className="absolute inset-6 grid grid-cols-3 grid-rows-3 gap-3">
        {Array.from({ length: 9 }).map((_, k) => (
          <div key={k} className="rounded-lg" style={{ background: [0, 1, 3, 4, 8].includes(k) ? soft : "transparent", border: `1.5px dashed ${soft}` }} />
        ))}
      </div>
    );
  if (level === 1)
    return (
      <div className="absolute inset-8 grid grid-cols-2 gap-4">
        <div className="rounded-xl" style={{ border: `2px solid ${ink}`, opacity: 0.6 }} />
        <div className="rounded-xl" style={{ border: `2px solid ${ink}`, opacity: 0.6 }} />
      </div>
    );
  if (level === 2)
    return (
      <div className="absolute inset-8 grid grid-cols-3 grid-rows-2 gap-2.5">
        {Array.from({ length: 6 }).map((_, k) => (
          <div key={k} className="rounded-lg" style={{ background: k === 1 || k === 4 ? "#f0583a" : soft }} />
        ))}
      </div>
    );
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="grid size-28 place-items-center rounded-2xl" style={{ border: `2px solid ${ink}` }}>
        <PiggyBank className="size-12" style={{ color: ink }} />
      </div>
    </div>
  );
}

function FaqItem({ q, a, open, onToggle }: { q: string; a: string; open: boolean; onToggle: () => void }) {
  return (
    <div className={`rounded-2xl border transition-colors duration-300 ${open ? "border-[#1d3f94]/20 bg-white" : "border-[#dfe3ed] bg-white/60 hover:bg-white"}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left md:px-6 md:py-5">
        <span className="font-brand text-[17px] font-semibold tracking-[-0.01em] md:text-lg">{q}</span>
        <span className={`grid size-8 shrink-0 place-items-center rounded-full transition-all duration-300 ${open ? "rotate-180 bg-[#1d3f94] text-white" : "bg-[#eef3fd] text-[#1d3f94]"}`}>
          <ChevronDown className="size-4" />
        </span>
      </button>
      <div className={`grid transition-all duration-400 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <p className="overflow-hidden px-5 text-[15px] leading-relaxed text-[#5a6480] md:px-6">
          <span className="block pb-5">{a}</span>
        </p>
      </div>
    </div>
  );
}

/* ─── Página ────────────────────────────────────────────────── */

interface Props { openLogin: boolean; openDemo?: boolean; redirectTo: string }

export default function LandingPage({ openLogin, openDemo = false, redirectTo }: Props) {
  const [loginOpen, setLoginOpen] = useState(openLogin);
  const [demoOpen, setDemoOpen] = useState(openDemo);
  const [scrolled, setScrolled] = useState(false);
  const [surface, setSurface] = useState<"web" | "app">("web");
  const [level, setLevel] = useState(2);
  const [faqOpen, setFaqOpen] = useState(0);

  const { ref: flowRef, progress: flowProgress } = useScrollProgress<HTMLDivElement>();
  const { ref: previewRef, progress: previewProgress } = useScrollProgress<HTMLDivElement>();

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 40);
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  const openLoginDialog = () => setLoginOpen(true);
  const openDemoDialog = () => setDemoOpen(true);

  // Etapa del flujo activa según el scroll.
  const flowP = Math.min(1, Math.max(0, (flowProgress - 0.2) / 0.6));
  const activeStage = Math.round(flowP * (FLOW.length - 1));
  // Inclinación del preview: llega plano cuando el bloque está centrado.
  const tilt = Math.max(0, 1 - previewProgress * 1.6);

  return (
    <div className="lp min-h-screen overflow-x-clip">
      {/* ─── NAV ─── */}
      <header className="fixed inset-x-0 top-0 z-40 px-4 pt-4">
        <div
          className={`mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl pl-4 pr-2 transition-all duration-500 ${
            scrolled ? "border border-[#dfe3ed] bg-white/85 shadow-[0_10px_40px_-20px_rgb(18_38_79/0.3)] backdrop-blur-xl" : "border border-transparent"
          }`}
        >
          <a href="#top" aria-label="Dehesa — inicio">
            <Logo size={28} tone="dark" />
          </a>
          <nav className="hidden items-center gap-1 text-[14px] text-[#434e6b] lg:flex">
            {[
              ["#flujo", "Cómo funciona"],
              ["#modulos", "Módulos"],
              ["#preview", "Web y app"],
              ["#faq", "Preguntas"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="rounded-lg px-3.5 py-2 transition-colors hover:bg-[#12264f]/5 hover:text-[#12264f]">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <button onClick={openLoginDialog} className="hidden h-10 rounded-xl px-4 text-[14px] font-medium text-[#12264f] transition-colors hover:bg-[#12264f]/5 sm:block">
              Ingresar
            </button>
            <DemoButton onClick={openDemoDialog} className="h-10 px-5 text-[14px]" />
          </div>
        </div>
      </header>

      {/* ─── HERO ─── */}
      <section id="top" className="relative isolate overflow-hidden">
        <div className="lp-furrows absolute inset-0 -z-10" />
        <div className="absolute right-[-12%] top-[8%] -z-10 size-[760px] rounded-full bg-[#dfe7f8] max-lg:hidden" />
        <div className="absolute right-[30%] top-[16%] -z-10 size-28 rounded-full bg-[#ebc66b]/70 max-lg:hidden" />

        <div className="relative mx-auto grid min-h-[100svh] max-w-7xl items-center gap-4 px-5 pb-16 pt-32 lg:grid-cols-[1.05fr_1fr] lg:pb-10 lg:pt-24">
          <div className="relative z-10">
            <div className="lp-rise mb-7 inline-flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3.5 text-[13px] text-[#434e6b] shadow-sm" style={{ animationDelay: "100ms" }}>
              <span className="rounded-full bg-[#dfe7f8] px-2.5 py-0.5 text-[12px] font-semibold text-[#1d3f94]">Nuevo</span>
              App de campo que funciona sin señal
            </div>

            <h1 className="font-brand text-[clamp(2.75rem,7vw,5.6rem)] font-semibold leading-[0.98] tracking-[-0.045em]">
              <SplitWords text="Tu granja porcina," delay={150} />
              <br />
              <span className="lp-word"><span style={{ ["--d" as string]: "450ms" } as CSSProperties}><Rotator /></span></span>
            </h1>

            <p className="lp-rise mt-7 max-w-lg text-lg leading-relaxed text-[#5a6480]" style={{ animationDelay: "550ms" }}>
              Deja el cuaderno y las planillas. Lleva madres, partos, lotes, sanidad, alimento y ventas en un solo sistema — desde la oficina y desde el galpón.
            </p>

            <div className="lp-rise mt-10 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "700ms" }}>
              <DemoButton onClick={openDemoDialog} className="h-14 px-8 text-[15px]">Solicitar una demo gratis</DemoButton>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border border-[#12264f]/15 bg-white px-7 text-[15px] font-medium text-[#12264f] transition-colors hover:border-[#1d3f94]/40"
              >
                <MessageCircle className="size-[18px] text-[#2a57c4]" />
                Escríbenos por WhatsApp
              </a>
            </div>

            <div className="lp-rise mt-12 flex flex-wrap gap-x-6 gap-y-3 text-[14px] text-[#5a6480]" style={{ animationDelay: "850ms" }}>
              {[
                { icon: Monitor, t: "Panel web" },
                { icon: Smartphone, t: "App Android / iOS" },
                { icon: Building2, t: "Multi-granja" },
                { icon: ShieldCheck, t: "Roles y permisos" },
              ].map((c) => (
                <span key={c.t} className="inline-flex items-center gap-2">
                  <c.icon className="size-4 text-[#2a57c4]" /> {c.t}
                </span>
              ))}
            </div>
          </div>

          {/* Escena 3D */}
          <div className="relative h-[380px] sm:h-[500px] lg:h-[640px]">
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-[0.55] sm:scale-[0.75] lg:scale-[0.92]">
              <Farm3D />
            </div>

            <div className="pointer-events-none absolute inset-0">
              <div className="lp-pop absolute left-0 top-[12%] sm:left-[4%]" style={{ ["--d" as string]: "1500ms" } as CSSProperties}>
                <div className="lp-float flex items-center gap-3 rounded-2xl bg-white p-3 pr-4 shadow-[0_20px_50px_-20px_rgb(18_38_79/0.35)]">
                  <span className="relative grid size-9 place-items-center rounded-xl bg-[#f0583a]/15 text-[#d06a4e]">
                    <span className="lp-ping absolute inset-0 rounded-xl bg-[#f0583a]/25" />
                    <CalendarHeart className="relative size-4" />
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold">Parto esperado hoy</p>
                    <p className="text-[12px] text-[#5a6480]">Madre 07 · Maternidad J-02</p>
                  </div>
                </div>
              </div>
              <div className="lp-pop absolute right-0 top-[62%] hidden sm:block" style={{ ["--d" as string]: "1750ms" } as CSSProperties}>
                <div className="lp-float rounded-2xl bg-white p-3.5 shadow-[0_20px_50px_-20px_rgb(18_38_79/0.35)]" style={{ ["--d" as string]: "-2s" } as CSSProperties}>
                  <p className="text-[12px] text-[#5a6480]">Lote L-08 · Engorde</p>
                  <p className="font-brand text-2xl font-semibold tracking-tight">98.4 <span className="text-sm text-[#5a6480]">kg prom.</span></p>
                  <div className="mt-2 flex h-8 items-end gap-1">
                    {[30, 42, 50, 61, 70, 82, 96].map((h, k) => (
                      <span key={k} className="w-3 rounded-sm" style={{ height: `${h}%`, background: k === 6 ? "#2a57c4" : "#dfe7f8" }} />
                    ))}
                  </div>
                </div>
              </div>
              <div className="lp-pop absolute bottom-[6%] left-[8%]" style={{ ["--d" as string]: "2000ms" } as CSSProperties}>
                <div className="lp-float flex items-center gap-2.5 rounded-full bg-white py-2 pl-2 pr-4 text-[13px] shadow-[0_20px_50px_-20px_rgb(18_38_79/0.35)]" style={{ ["--d" as string]: "-4s" } as CSSProperties}>
                  <span className="grid size-6 place-items-center rounded-full bg-[#2a57c4] text-white">
                    <Check className="size-3.5" />
                  </span>
                  Lote L-10 vacunado · 51 cerdos
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── MARQUESINA ─── */}
      <div className="relative z-10 overflow-hidden border-y border-[#dfe3ed] bg-white py-5">
        <div className="lp-marquee">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
              {MODULES.map((m) => (
                <span key={m} className="flex items-center font-brand text-2xl font-semibold tracking-[-0.03em] text-[#12264f] md:text-3xl">
                  <span className="px-7">{m}</span>
                  <LogoMark size={22} tone="dark" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ─── FLUJO ─── */}
      <section id="flujo" className="relative py-28 md:py-40">
        <div className="mx-auto max-w-7xl px-5">
          <div className="grid gap-10 md:grid-cols-2 md:items-end">
            <Reveal>
              <Eyebrow>El ciclo completo</Eyebrow>
              <h2 className="font-brand text-[clamp(2.2rem,5vw,4rem)] font-semibold leading-[1] tracking-[-0.04em]">
                Del servicio a la venta, <span className="text-[#2a57c4]">sin perder el hilo.</span>
              </h2>
            </Reveal>
            <Reveal delay={120}>
              <p className="max-w-md text-lg leading-relaxed text-[#5a6480] md:ml-auto">
                Dehesa sigue a cada madre y a cada lote por todas las etapas. Calcula fechas, avisa lo que toca hacer y guarda la historia completa.
              </p>
            </Reveal>
          </div>

          <div ref={flowRef} className="relative mt-20">
            <div className="absolute left-0 right-0 top-[27px] hidden h-[3px] rounded-full bg-[#12264f]/[0.07] md:block">
              <div className="h-full rounded-full bg-[#2a57c4] transition-[width] duration-300 ease-out" style={{ width: `${(activeStage / (FLOW.length - 1)) * 100}%` }} />
            </div>
            <ol className="relative grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-4 md:grid-cols-8">
              {FLOW.map((s, i) => {
                const on = i <= activeStage;
                const current = i === activeStage;
                return (
                  <li key={s.name} className="flex flex-col items-start md:items-center md:text-center">
                    <span
                      className={`relative grid size-14 place-items-center rounded-2xl border transition-all duration-500 ${
                        on ? "border-[#1d3f94] bg-[#1d3f94] text-white" : "border-[#dfe3ed] bg-white text-[#a0a7b8]"
                      } ${current ? "scale-110 shadow-[0_15px_35px_-12px_rgb(29_63_148/0.6)]" : ""}`}
                    >
                      {current && <span className="lp-ping absolute inset-0 rounded-2xl bg-[#2a57c4]/25" />}
                      <s.icon className="relative size-5" />
                    </span>
                    <p className={`mt-4 font-brand text-lg font-semibold tracking-tight transition-colors ${on ? "text-[#12264f]" : "text-[#a0a7b8]"}`}>{s.name}</p>
                    <p className="text-[13px] text-[#5a6480]">{s.meta}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* ─── MÓDULOS (bento) ─── */}
      <section id="modulos" className="relative bg-[#e8edf8] py-28 md:py-36">
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="mb-14 max-w-2xl">
            <Eyebrow>Módulos</Eyebrow>
            <h2 className="font-brand text-[clamp(2.2rem,5vw,4rem)] font-semibold leading-[1] tracking-[-0.04em]">
              Hecho para el día a día de una granja porcina.
            </h2>
          </Reveal>

          <div className="grid gap-4 lg:grid-cols-6">
            <BentoCard className="lg:col-span-4 lg:row-span-2">
              <CardHead
                icon={HeartPulse}
                title="Reproducción que se calcula sola"
                desc="Registra el servicio y Dehesa arma el calendario: confirmación, traslado a maternidad, parto estimado y destete."
              />
              <GestationRing />
              <div className="mt-auto grid grid-cols-3 gap-3 pt-8">
                {[
                  { v: "12", l: "Nacidos vivos", s: "última camada" },
                  { v: "11", l: "Destetados", s: "día 24" },
                  { v: "7.2 kg", l: "Peso al destete", s: "promedio" },
                ].map((m) => (
                  <div key={m.l} className="rounded-2xl bg-[#f6f8fc] p-4">
                    <p className="font-brand text-2xl font-semibold tracking-tight md:text-3xl">{m.v}</p>
                    <p className="mt-1 text-[13px] font-medium">{m.l}</p>
                    <p className="text-[11px] text-[#5a6480]">{m.s}</p>
                  </div>
                ))}
              </div>
            </BentoCard>

            <BentoCard className="lg:col-span-2" delay={100}>
              <CardHead icon={Bell} title="Alertas y tareas" desc="Avisos al celular de la persona correcta, en el momento correcto." />
              <AlertStack />
            </BentoCard>

            <BentoCard className="lg:col-span-2" delay={150}>
              <CardHead icon={CloudOff} title="Funciona sin señal" desc="La app guarda todo en el teléfono y lo envía cuando vuelve la conexión." />
              <OfflineSync />
            </BentoCard>

            <BentoCard className="lg:col-span-2" delay={100}>
              <CardHead icon={Boxes} title="Almacenes" desc="Stock por almacén, transferencias, conteos y consumo por lote." />
              <StockBars />
            </BentoCard>

            <BentoCard className="lg:col-span-2" delay={150}>
              <CardHead icon={ShoppingCart} title="Ventas y finanzas" desc="Pedidos, despachos, cobros, caja y cuentas por pagar." />
              <SalesSpark />
            </BentoCard>

            <BentoCard className="lg:col-span-2" delay={200}>
              <CardHead icon={Stethoscope} title="Sanidad" desc="Calendario de vacunas, tratamientos y un asistente de diagnóstico." />
              <div className="mt-6 flex flex-wrap gap-2">
                {[
                  { t: "Mycoplasma", s: "L-10 · mañana", c: "#2a57c4" },
                  { t: "Circovirus", s: "L-11 · 3 días", c: "#3f6fb5" },
                  { t: "Hierro", s: "Camada M-07 · hoy", c: "#f0583a" },
                  { t: "Desparasitación", s: "Recría · vie", c: "#c79a1e" },
                ].map((v) => (
                  <span key={v.t} className="inline-flex items-center gap-2 rounded-full border border-[#dfe3ed] bg-white px-3 py-1.5 text-[12px]">
                    <span className="size-2 rounded-full" style={{ background: v.c }} />
                    <span className="font-medium">{v.t}</span>
                    <span className="text-[#5a6480]">{v.s}</span>
                  </span>
                ))}
              </div>
            </BentoCard>
          </div>
        </div>
      </section>

      {/* ─── PREVIEW WEB + APP ─── */}
      <section id="preview" className="relative isolate overflow-hidden bg-[#dfe7f8] py-28 md:py-40">
        <div className="lp-furrows absolute inset-0 -z-10" />
        <div className="mx-auto max-w-7xl px-5">
          <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
            <Reveal className="max-w-2xl">
              <p className="mb-5 inline-flex rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#1d3f94]">Una plataforma, dos herramientas</p>
              <h2 className="font-brand text-[clamp(2.2rem,5vw,4rem)] font-semibold leading-[1] tracking-[-0.04em]">
                La oficina decide. <span className="text-[#2a57c4]">El galpón registra.</span>
              </h2>
            </Reveal>
            <Reveal delay={120}>
              <div className="relative inline-flex rounded-xl bg-white p-1 text-sm shadow-sm">
                <span
                  className="absolute inset-y-1 w-[calc(50%-4px)] rounded-lg bg-[#1d3f94] transition-transform duration-500 ease-[cubic-bezier(.7,0,.2,1)]"
                  style={{ transform: surface === "web" ? "translateX(0)" : "translateX(100%)" }}
                />
                {(["web", "app"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSurface(s)}
                    className={`relative z-10 inline-flex w-36 items-center justify-center gap-2 rounded-lg py-2.5 font-medium transition-colors ${surface === s ? "text-white" : "text-[#434e6b] hover:text-[#12264f]"}`}
                  >
                    {s === "web" ? <LayoutDashboard className="size-4" /> : <Smartphone className="size-4" />}
                    {s === "web" ? "Panel web" : "App móvil"}
                  </button>
                ))}
              </div>
            </Reveal>
          </div>

          <div ref={previewRef} className={`relative mt-16 ${previewProgress > 0.15 ? "is-in" : ""}`} style={{ perspective: 2000 }}>
            <div
              className="transition-[opacity,filter,transform] duration-700"
              style={{
                transform: `rotateX(${tilt * 22}deg) scale(${1 - tilt * 0.06})`,
                transformOrigin: "50% 0%",
                opacity: surface === "app" ? 0.4 : 1,
                filter: surface === "app" ? "blur(2px)" : "none",
              }}
            >
              <div className="mx-auto max-w-5xl md:mr-24 lg:mr-36">
                <WebPreview />
              </div>
            </div>
            <div
              className="absolute bottom-[-60px] right-0 hidden transition-transform duration-700 ease-[cubic-bezier(.2,.8,.1,1)] md:block lg:right-4"
              style={{ transform: `translateY(${tilt * 120}px) rotate(${surface === "app" ? 0 : 6}deg) scale(${surface === "app" ? 1.12 : 1})` }}
            >
              <PhonePreview offline={surface === "app"} />
            </div>
            <div className="mt-10 flex justify-center md:hidden">
              <PhonePreview />
            </div>
          </div>

          <div className="mt-28 grid gap-6 md:grid-cols-2">
            {[
              {
                key: "web",
                icon: LayoutDashboard,
                title: "Panel web · para administrar",
                items: ["Indicadores de producción al día", "Infraestructura, personal y permisos", "Ventas, finanzas y reportes", "Mapa 3D de galpones y jaulas"],
              },
              {
                key: "app",
                icon: Smartphone,
                title: "App móvil · para el galpón",
                items: ["Partos, pesajes, movimientos y bajas", "Tareas del día con avisos al celular", "Código QR en cada animal", "Registra sin señal, se sincroniza sola"],
              },
            ].map((col, i) => (
              <Reveal key={col.key} delay={i * 120}>
                <div
                  onMouseEnter={() => setSurface(col.key as "web" | "app")}
                  className={`h-full rounded-[28px] border p-7 transition-all duration-500 ${surface === col.key ? "border-[#1d3f94]/25 bg-white shadow-[0_24px_60px_-36px_rgb(18_38_79/0.45)]" : "border-transparent bg-white/55"}`}
                >
                  <span className="mb-5 grid size-11 place-items-center rounded-2xl bg-[#1d3f94] text-white">
                    <col.icon className="size-5" />
                  </span>
                  <h3 className="font-brand text-2xl font-semibold tracking-[-0.02em]">{col.title}</h3>
                  <ul className="mt-5 space-y-3">
                    {col.items.map((it) => (
                      <li key={it} className="flex items-center gap-3 text-[15px] text-[#434e6b]">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#dfe7f8] text-[#1d3f94]">
                          <Check className="size-3" />
                        </span>
                        {it}
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-24 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <Stat to={114} label="días de gestación seguidos y calculados por madre" />
            <Stat to={12} label="módulos conectados en un mismo flujo" />
            <Stat to={4} label="niveles para ordenar tu granja: granja → jaula" />
            <Stat to={0} suffix=" cuadernos" label="todo queda registrado con fecha, hora y responsable" />
          </div>
        </div>
      </section>

      {/* ─── INFRAESTRUCTURA 3D ─── */}
      <section id="granja" className="relative overflow-hidden py-28 md:py-36">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <Reveal>
              <Eyebrow>Tu granja, ordenada</Eyebrow>
              <h2 className="font-brand text-[clamp(2.2rem,5vw,4rem)] font-semibold leading-[1] tracking-[-0.04em]">
                Cada jaula tiene su lugar. <span className="text-[#2a57c4]">Y su historia.</span>
              </h2>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-[#5a6480]">
                Arma la estructura real de tu granja y mírala en 3D. Sabes qué hay en cada jaula, qué está libre y qué toca limpiar.
              </p>
            </Reveal>
            <ul className="mt-10 space-y-2">
              {LEVELS.map((lv, i) => (
                <Reveal key={lv.name} as="li" delay={i * 80}>
                  <button
                    onMouseEnter={() => setLevel(i)}
                    onFocus={() => setLevel(i)}
                    onClick={() => setLevel(i)}
                    className={`flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-all duration-300 ${level === i ? "border-[#dfe3ed] bg-white shadow-[0_20px_50px_-30px_rgb(18_38_79/0.45)]" : "border-transparent hover:bg-white/60"}`}
                  >
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${level === i ? "bg-[#1d3f94] text-white" : "bg-[#12264f]/5 text-[#5a6480]"}`}>
                      <lv.icon className="size-[18px]" />
                    </span>
                    <span>
                      <span className="flex items-center gap-2">
                        <span className="text-[12px] tabular-nums text-[#a0a7b8]">0{i + 1}</span>
                        <span className="font-brand text-lg font-semibold tracking-tight">{lv.name}</span>
                      </span>
                      <span className={`grid transition-all duration-300 ${level === i ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                        <span className="overflow-hidden text-sm leading-relaxed text-[#5a6480]">{lv.desc}</span>
                      </span>
                    </span>
                  </button>
                </Reveal>
              ))}
            </ul>
          </div>
          <InfraLayers active={level} onHover={setLevel} />
        </div>
      </section>

      {/* ─── DEMO ─── */}
      <section id="demo" className="px-4">
        <Reveal>
          <div className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-[40px] bg-[#1d3f94] px-6 py-20 text-white md:px-14 md:py-24">
            <div className="absolute -right-24 -top-24 -z-10 size-96 rounded-full bg-[#2a57c4]" />
            <div className="absolute -bottom-40 -left-24 -z-10 size-80 rounded-full bg-white/10" />
            <div className="grid gap-14 lg:grid-cols-[1.1fr_1fr] lg:items-center">
              <div>
                <Eyebrow light>Demo personalizada · sin costo</Eyebrow>
                <h2 className="font-brand text-[clamp(2.4rem,5.5vw,4.6rem)] font-semibold leading-[0.98] tracking-[-0.045em]">
                  Mira Dehesa funcionando con tu granja.
                </h2>
                <p className="mt-6 max-w-md text-lg leading-relaxed text-white/75">
                  Te mostramos el sistema con tus galpones, tus fases y tu forma de trabajar. Sin compromiso.
                </p>
                <div className="mt-10 flex flex-col gap-3 sm:flex-row">
                  <button
                    onClick={openDemoDialog}
                    className="lp-shine group inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-[#f6f8fc] px-8 text-[15px] font-semibold text-[#12264f] transition-transform hover:scale-[1.03] active:scale-95"
                  >
                    Solicitar mi demo
                    <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-1" />
                  </button>
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border border-white/25 px-7 text-[15px] font-medium text-white transition-colors hover:bg-white/10"
                  >
                    <MessageCircle className="size-[18px]" /> WhatsApp
                  </a>
                </div>
              </div>

              <ol className="space-y-3">
                {DEMO_STEPS.map((s, i) => (
                  <Reveal key={s.title} as="li" delay={i * 120}>
                    <div className="flex gap-4 rounded-3xl bg-white/[0.08] p-5 backdrop-blur-sm transition-colors hover:bg-white/[0.12]">
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#f6f8fc] text-[#1d3f94]">
                        <s.icon className="size-5" />
                      </span>
                      <div>
                        <p className="text-[13px] text-white/60">Paso {i + 1}</p>
                        <p className="font-brand text-xl font-semibold tracking-tight">{s.title}</p>
                        <p className="mt-1 text-[14px] leading-relaxed text-white/70">{s.desc}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </ol>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ─── FAQ ─── */}
      <section id="faq" className="py-28 md:py-36">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <div className="lg:sticky lg:top-28">
              <Eyebrow>Preguntas frecuentes</Eyebrow>
              <h2 className="font-brand text-[clamp(2.2rem,5vw,3.6rem)] font-semibold leading-[1] tracking-[-0.04em]">
                Lo que más nos preguntan.
              </h2>
              <p className="mt-6 max-w-sm text-lg leading-relaxed text-[#5a6480]">
                ¿No encuentras tu respuesta? Escríbenos y te respondemos directo.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-[#12264f]/15 bg-white px-5 text-[14px] font-medium transition-colors hover:border-[#1d3f94]/40"
                >
                  <MessageCircle className="size-4 text-[#2a57c4]" /> WhatsApp
                </a>
                <DemoButton onClick={openDemoDialog} className="h-12 px-6 text-[14px]" />
              </div>
            </div>
          </Reveal>
          <div className="space-y-3">
            {FAQ.map((f, i) => (
              <Reveal key={f.q} delay={i * 50}>
                <FaqItem q={f.q} a={f.a} open={faqOpen === i} onToggle={() => setFaqOpen(faqOpen === i ? -1 : i)} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-[#dfe3ed] bg-white/50 px-5 py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 md:flex-row">
          <div className="flex flex-col items-center gap-2 md:items-start">
            <Logo size={30} tone="dark" />
            <p className="text-[13px] text-[#5a6480]">Software de gestión porcina · Hecho en Bolivia</p>
          </div>
          <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-[14px] text-[#5a6480]">
            <a href="#flujo" className="hover:text-[#12264f]">Cómo funciona</a>
            <a href="#modulos" className="hover:text-[#12264f]">Módulos</a>
            <a href="#faq" className="hover:text-[#12264f]">Preguntas</a>
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="hover:text-[#12264f]">WhatsApp +591 67749450</a>
            <button onClick={openLoginDialog} className="font-medium text-[#12264f]">Ingresar</button>
          </nav>
          <p className="text-[12px] text-[#a0a7b8]">© {new Date().getFullYear()} Dehesa</p>
        </div>
      </footer>

      <LoginDialog
        open={loginOpen}
        onOpenChange={setLoginOpen}
        redirectTo={redirectTo}
        onRequestDemo={() => {
          setLoginOpen(false);
          setDemoOpen(true);
        }}
      />
      <DemoDialog open={demoOpen} onOpenChange={setDemoOpen} />
    </div>
  );
}
