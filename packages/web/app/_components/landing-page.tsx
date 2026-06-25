"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  BarChart3, Package, Heart, Bell, ShoppingCart, Archive,
  ArrowRight, ChevronDown, Check, Building2, MapPin, Layers,
} from "lucide-react";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { persistAccessToken } from "@/lib/auth-storage";
import { apiFetch } from "@/lib/api";

function useReveal(threshold = 0.1) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

const rv = (visible: boolean, delay = 0) =>
  `transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}` +
  (delay ? ` delay-[${delay}ms]` : "");

/* ─── Data ─────────────────────────────────────────────────────── */

const FEATURES = [
  { icon: Package,   title: "Gestión de lotes",       desc: "Control completo desde el destete hasta la venta. Trazabilidad en cada etapa productiva sin papel." },
  { icon: Heart,     title: "Control reproductivo",    desc: "Ciclos, servicios, gestaciones y partos. El sistema calcula fechas y lanza alertas automáticas." },
  { icon: Bell,      title: "Alertas inteligentes",    desc: "Notificaciones proactivas de partos esperados, vacunas vencidas y tratamientos en curso." },
  { icon: BarChart3, title: "Reportes y analítica",    desc: "Indicadores de productividad, mortalidad y conversión alimenticia en tiempo real." },
  { icon: Archive,   title: "Inventario y almacén",    desc: "Control de insumos, medicamentos y alimentos con trazabilidad de consumo por lote." },
  { icon: ShoppingCart, title: "Ventas y clientes",   desc: "Pedidos, despachos, cobros y liquidaciones integradas al flujo productivo." },
];

const STATS = [
  { value: "3.000+", label: "Reproductoras gestionadas" },
  { value: "98.5%",  label: "Uptime garantizado" },
  { value: "6",      label: "Módulos integrados" },
  { value: "−40%",   label: "Tiempo en registros" },
];

const STEPS = [
  { n: "01", title: "Configura tu granja",      desc: "Registra galpones, ambientes y jaulas. El sistema adapta los flujos a tu estructura física." },
  { n: "02", title: "Registra tus animales",    desc: "Ingresa madres, verracos y lotes. Toda la trazabilidad queda centralizada desde el primer día." },
  { n: "03", title: "Toma mejores decisiones",  desc: "Reportes y alertas en tiempo real para maximizar la productividad de tu granja." },
];

const WHY = [
  "Interfaz móvil para uso en campo",
  "Sin instalación, 100% en la nube",
  "Soporte en español, respuesta en 24 h",
  "Datos seguros con respaldo diario",
];

/* ─── Sub-components ─────────────────────────────────────────────── */

/**
 * Frame de teléfono con placeholder.
 * Reemplaza `src` con el screenshot real de la app cuando esté listo.
 */
function PhoneMockup({ label, src }: { label: string; src: string }) {
  return (
    <div className="shrink-0 bg-[#0F0E0B] rounded-[36px] p-3 shadow-2xl ring-1 ring-white/10">
      <div className="bg-[#1A1A18] rounded-[26px] overflow-hidden" style={{ width: 220, height: 460 }}>
        {/* status bar */}
        <div className="px-5 pt-3 pb-2 flex justify-between text-[8px] text-white/30">
          <span>9:41</span><span>●●●</span>
        </div>
        {/* screenshot placeholder */}
        <div className="relative mx-0" style={{ height: 404 }}>
          <img
            src={src}
            alt={`Greeet app — ${label}`}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          {/* label overlay */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <span className="text-white/20 text-xs uppercase tracking-widest">{label}</span>
            <span className="text-white/10 text-[9px]">screenshot próximamente</span>
          </div>
        </div>
        {/* home bar */}
        <div className="flex justify-center py-2">
          <div className="w-12 h-0.5 bg-white/20 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/** Navegación de infraestructura — árbol visual */
function InfraMap() {
  return (
    <div className="font-mono text-xs select-none">
      {/* Granja root */}
      <div className="flex items-center gap-2 mb-3">
        <Building2 className="size-4 text-[#2D5016]" />
        <span className="font-semibold">Granja El Sauce</span>
      </div>
      {/* Galpones */}
      {[
        {
          id: "G-01 Norte", cap: 120,
          ambientes: [
            { id: "Maternidad", jaulas: ["J-01 · Madre 04 — Gestante", "J-02 · Madre 07 — Lactando"] },
            { id: "Cuarentena", jaulas: ["J-03 · Vacío"] },
          ],
        },
        {
          id: "G-02 Sur", cap: 80,
          ambientes: [
            { id: "Engorde A", jaulas: ["J-04 · Lote L-08 (42 cerdos)", "J-05 · Lote L-09 (38 cerdos)"] },
          ],
        },
      ].map((galpon, gi, arr) => (
        <div key={galpon.id} className="ml-3 mb-1">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[#888080]">{gi < arr.length - 1 ? "├" : "└"}──</span>
            <Layers className="size-3 text-[#888080]" />
            <span className="font-medium">{galpon.id}</span>
            <span className="text-[#888080] ml-1">({galpon.cap} plazas)</span>
          </div>
          {galpon.ambientes.map((amb, ai, aarr) => (
            <div key={amb.id} className="ml-6 mb-1">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[#888080]">{ai < aarr.length - 1 ? "├" : "└"}──</span>
                <MapPin className="size-3 text-[#888080]" />
                <span>{amb.id}</span>
              </div>
              {amb.jaulas.map((j, ji, jarr) => (
                <div key={j} className="ml-12 flex items-center gap-1.5 text-[#888080]">
                  <span>{ji < jarr.length - 1 ? "├" : "└"}──</span>
                  <span className="text-[11px]">{j}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Browser frame con imagen placeholder — reemplazar src con screenshot real */
function WebMockup() {
  return (
    <div className="bg-white rounded-xl overflow-hidden shadow-2xl border border-[#E8E2D8] w-full">
      {/* browser chrome */}
      <div className="bg-[#F2EDE5] px-4 py-2.5 flex items-center gap-3 border-b border-[#E8E2D8]">
        <div className="flex gap-1.5">
          {[0, 1, 2].map(i => (
            <div key={i} className="w-2.5 h-2.5 rounded-full bg-[#E8E2D8]" />
          ))}
        </div>
        <div className="flex-1 bg-white rounded text-[10px] text-[#888080] px-3 py-1">
          greeet.app/dashboard
        </div>
      </div>
      {/* placeholder image — replace with real screenshot */}
      <img
        src="https://placehold.co/1200x500/faf8f3/c4b49a?text=Panel+Web+—+screenshot+próximamente"
        alt="Panel web administrativo Greeet"
        className="w-full object-cover"
        loading="lazy"
      />
    </div>
  );
}

/* ─── Main component ─────────────────────────────────────────────── */

interface Props { openLogin: boolean; redirectTo: string; }

export default function LandingPage({ openLogin, redirectTo }: Props) {
  const [loginOpen, setLoginOpen] = useState(openLogin);
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();

  const statsReveal    = useReveal();
  const featuresReveal = useReveal();
  const appReveal      = useReveal();
  const webReveal      = useReveal();
  const infraReveal    = useReveal();
  const stepsReveal    = useReveal();
  const quoteReveal    = useReveal();
  const whyReveal      = useReveal();
  const ctaReveal      = useReveal();

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 48);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  const login = useMutation({
    mutationFn: async () => {
      const res = await apiFetch("/auth/login", { method: "POST", json: { email, password } });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Error al iniciar sesión");
      }
      return res.json() as Promise<{ accessToken: string }>;
    },
    onSuccess: (data) => {
      persistAccessToken(data.accessToken);
      toast.success("Sesión iniciada");
      setLoginOpen(false);
      router.push(redirectTo || "/dashboard");
      router.refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleKey = (e: React.KeyboardEvent) => { if (e.key === "Enter") login.mutate(); };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#141210]" style={{ fontFamily: "var(--font-geist-mono)" }}>

      {/* ─── NAV ─── */}
      <header className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${scrolled ? "bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E8E2D8]" : "bg-transparent"}`}>
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <span className={`text-base font-bold tracking-tight transition-colors ${scrolled ? "text-[#141210]" : "text-white"}`}>Greeet</span>
          <nav className={`hidden md:flex items-center gap-7 text-sm transition-colors ${scrolled ? "text-[#666059]" : "text-white/70"}`}>
            <a href="#features"      className="hover:text-[#141210] transition-colors">Funcionalidades</a>
            <a href="#app"           className="hover:text-[#141210] transition-colors">La app</a>
            <a href="#panel"         className="hover:text-[#141210] transition-colors">El panel</a>
            <a href="#infraestructura" className="hover:text-[#141210] transition-colors">Infraestructura</a>
          </nav>
          <button
            onClick={() => setLoginOpen(true)}
            className={`text-sm font-medium px-5 py-2 rounded-full border transition-all duration-200 ${scrolled ? "border-[#141210] text-[#141210] hover:bg-[#141210] hover:text-[#FAF8F3]" : "border-white/50 text-white hover:border-white hover:bg-white/10"}`}
          >
            Acceder
          </button>
        </div>
      </header>

      {/* ─── HERO ─── */}
      <section className="relative h-screen min-h-[600px] flex flex-col items-center justify-center overflow-hidden">
        {/* Cerdo blanco en granja — Unsplash */}
        <img
          src="https://images.unsplash.com/photo-1516467508483-a7212febe31a?auto=format&fit=crop&w=1920&q=80"
          alt="Cerda en granja porcina"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ filter: "brightness(0.38)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/50" />
        <div className="relative z-10 text-center px-6 max-w-4xl mx-auto">
          <p className="text-[#C4B49A] text-[0.65rem] tracking-[0.3em] uppercase mb-6 animate-[fadeIn_0.8s_ease_both]">
            Software de gestión porcina
          </p>
          <h1 className="text-5xl md:text-7xl font-bold text-white leading-[1.06] mb-6 animate-[fadeInUp_0.9s_ease_both]">
            Toda tu granja.<br />
            <span className="text-[#C4B49A]">Un solo sistema.</span>
          </h1>
          <p className="text-white/65 text-lg md:text-xl max-w-xl mx-auto mb-10 leading-relaxed animate-[fadeInUp_1s_0.15s_ease_both]">
            Trazabilidad completa, alertas automáticas y reportes en tiempo real para granjas porcinas modernas.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center animate-[fadeInUp_1s_0.3s_ease_both]">
            <button
              onClick={() => setLoginOpen(true)}
              className="group inline-flex items-center justify-center gap-2 bg-white text-[#141210] px-8 py-3.5 rounded-full font-semibold text-sm hover:bg-[#FAF8F3] transition-colors"
            >
              Acceder al panel
              <ArrowRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
            <a
              href="#features"
              className="inline-flex items-center justify-center gap-2 text-white/80 px-8 py-3.5 rounded-full text-sm border border-white/25 hover:border-white/55 hover:text-white transition-all"
            >
              Ver funcionalidades
            </a>
          </div>
        </div>
        <a href="#stats" className="absolute bottom-8 left-1/2 -translate-x-1/2 text-white/40 hover:text-white/70 transition-colors animate-bounce" aria-label="Ir abajo">
          <ChevronDown className="size-6" />
        </a>
      </section>

      {/* ─── STATS ─── */}
      <section id="stats" className="border-b border-[#E8E2D8]">
        <div ref={statsReveal.ref} className="max-w-6xl mx-auto px-6 py-16 grid grid-cols-2 md:grid-cols-4 gap-8">
          {STATS.map((s, i) => (
            <div
              key={s.label}
              className={`text-center transition-all duration-700 ${statsReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`}
              style={{ transitionDelay: `${i * 90}ms` }}
            >
              <p className="text-3xl md:text-4xl font-bold tracking-tight mb-1">{s.value}</p>
              <p className="text-xs text-[#888080] leading-snug">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section id="features" className="py-24 md:py-32">
        <div className="max-w-6xl mx-auto px-6">
          <div
            ref={featuresReveal.ref}
            className={`mb-14 transition-all duration-700 ${featuresReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
          >
            <p className="text-[0.65rem] tracking-[0.25em] uppercase text-[#888080] mb-3">Funcionalidades</p>
            <h2 className="text-3xl md:text-4xl font-bold max-w-md leading-tight">
              Todo lo que necesita una granja profesional
            </h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-[#E8E2D8]">
            {FEATURES.map((f, i) => (
              <div
                key={f.title}
                className={`bg-[#FAF8F3] p-8 transition-all duration-700 ${featuresReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
                style={{ transitionDelay: `${i * 70}ms` }}
              >
                <f.icon className="size-5 mb-5 text-[#2D5016]" />
                <h3 className="font-semibold mb-2 text-sm">{f.title}</h3>
                <p className="text-xs text-[#888080] leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── APP MÓVIL ─── */}
      <section id="app" className="py-24 md:py-32 bg-[#0F0E0B] overflow-hidden">
        <div className="max-w-6xl mx-auto px-6">
          <div
            ref={appReveal.ref}
            className={`mb-14 transition-all duration-700 ${appReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
          >
            <p className="text-[0.65rem] tracking-[0.25em] uppercase text-[#888080] mb-3">App móvil · Para gestionar en campo</p>
            <h2 className="text-3xl md:text-4xl font-bold text-white leading-tight max-w-lg">
              En manos del operario, donde ocurre todo
            </h2>
            <p className="text-white/45 mt-4 text-sm leading-relaxed max-w-md">
              La app está diseñada para quien trabaja en el galpón: registra partos, movimientos, tratamientos y observaciones desde el celular, con o sin señal.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-12 items-center">
            {/* phones — 3 frames escalonados, más grandes */}
            <div
              className={`flex gap-4 items-end justify-center md:justify-start transition-all duration-700 delay-150 ${appReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"}`}
            >
              {/* Reemplaza cada src con el screenshot real de la app cuando esté listo */}
              <div style={{ transform: "translateY(24px)" }}>
                <PhoneMockup label="Alertas"   src="https://placehold.co/220x404/1a1a18/333333" />
              </div>
              <PhoneMockup label="Dashboard" src="https://placehold.co/220x404/1a1a18/333333" />
              <div style={{ transform: "translateY(24px)" }} className="hidden sm:block">
                <PhoneMockup label="Lotes"     src="https://placehold.co/220x404/1a1a18/333333" />
              </div>
            </div>

            {/* feature list */}
            <div
              className={`space-y-8 transition-all duration-700 delay-300 ${appReveal.visible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-6"}`}
            >
              {[
                { t: "Registro en campo",       d: "Partos, servicios, movimientos, bajas y observaciones desde el galpón, sin volver a la oficina." },
                { t: "Alertas en tiempo real",   d: "El operario recibe notificaciones push de cada evento crítico: parto esperado, vacuna vencida, destete." },
                { t: "Sin papel, sin errores",   d: "Elimina las planillas manuales. Cada registro queda en el historial con fecha, hora y responsable." },
              ].map((item) => (
                <div key={item.t}>
                  <p className="text-white text-sm font-semibold mb-1.5">{item.t}</p>
                  <p className="text-white/40 text-xs leading-relaxed">{item.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── PANEL WEB ─── */}
      <section id="panel" className="py-24 md:py-32">
        <div className="max-w-6xl mx-auto px-6">
          <div
            ref={webReveal.ref}
            className={`mb-14 transition-all duration-700 ${webReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
          >
            <p className="text-[0.65rem] tracking-[0.25em] uppercase text-[#888080] mb-3">Panel web · Para administrar la operación</p>
            <h2 className="text-3xl md:text-4xl font-bold leading-tight max-w-lg">
              El centro de comando del administrador
            </h2>
            <p className="text-[#666059] mt-4 text-sm leading-relaxed max-w-md">
              El panel web es para quien toma decisiones: configura la infraestructura, gestiona usuarios y roles, revisa reportes y supervisa todo lo que ocurre en la granja.
            </p>
          </div>

          <div className={`transition-all duration-700 delay-150 ${webReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
            <WebMockup />
          </div>

          <div className="grid md:grid-cols-3 gap-8 mt-12">
            {[
              { icon: Building2, t: "Roles y operarios",         d: "Crea cuentas para cada operario con permisos específicos. El administrador ve todo; el operario, solo su área." },
              { icon: BarChart3, t: "Reportes y exportación",    d: "Producción, mortalidad, conversión y ventas. Descarga en Excel o PDF para reportar a dirección o clientes." },
              { icon: Layers,    t: "Configuración por granja",   d: "Cada granja tiene su propia infraestructura, flujos y usuarios. Multi-granja desde una sola cuenta." },
            ].map((item, i) => (
              <div
                key={item.t}
                className={`transition-all duration-700 ${webReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
                style={{ transitionDelay: `${i * 100 + 250}ms` }}
              >
                <item.icon className="size-5 mb-4 text-[#2D5016]" />
                <h3 className="font-semibold text-sm mb-1">{item.t}</h3>
                <p className="text-xs text-[#888080] leading-relaxed">{item.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── INFRAESTRUCTURA / MAPA ─── */}
      <section id="infraestructura" className="py-24 md:py-32 bg-[#F2EDE5]">
        <div className="max-w-6xl mx-auto px-6">
          <div
            ref={infraReveal.ref}
            className={`mb-14 transition-all duration-700 ${infraReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
          >
            <p className="text-[0.65rem] tracking-[0.25em] uppercase text-[#888080] mb-3">Infraestructura · Mapa</p>
            <h2 className="text-3xl md:text-4xl font-bold leading-tight max-w-lg">
              Tu granja organizada, nivel a nivel
            </h2>
            <p className="text-[#666059] mt-4 text-sm leading-relaxed max-w-md">
              Modela la estructura física real de tu granja. Cada galpón, ambiente y jaula queda mapeado en el sistema.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-12 items-start">
            {/* mapa árbol */}
            <div
              className={`bg-white rounded-2xl p-8 border border-[#E8E2D8] transition-all duration-700 ${infraReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
            >
              <p className="text-xs text-[#888080] mb-5 uppercase tracking-widest">Vista de mapa</p>
              <InfraMap />
            </div>

            {/* niveles explicados */}
            <div
              className={`space-y-8 transition-all duration-700 delay-150 ${infraReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
            >
              {[
                {
                  icon: Building2,
                  level: "Nivel 1",
                  title: "Galpones",
                  desc: "El contenedor físico principal. Cada galpón tiene capacidad, estado y ubicación. Puedes tener N galpones por granja.",
                },
                {
                  icon: MapPin,
                  level: "Nivel 2",
                  title: "Ambientes",
                  desc: "Subdivisiones del galpón por uso: Maternidad, Engorde, Cuarentena, Recría. El sistema adapta las alertas según el tipo.",
                },
                {
                  icon: Layers,
                  level: "Nivel 3",
                  title: "Jaulas",
                  desc: "La unidad mínima. Cada jaula tiene un animal o lote asignado, con trazabilidad completa de ocupación y eventos.",
                },
              ].map((item) => (
                <div key={item.title} className="flex gap-5">
                  <div className="shrink-0 w-8 h-8 bg-white border border-[#E8E2D8] rounded-lg flex items-center justify-center">
                    <item.icon className="size-4 text-[#2D5016]" />
                  </div>
                  <div>
                    <p className="text-[0.65rem] text-[#888080] uppercase tracking-widest mb-0.5">{item.level}</p>
                    <h3 className="font-semibold text-sm mb-1">{item.title}</h3>
                    <p className="text-xs text-[#888080] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section id="how" className="py-24 md:py-32">
        <div className="max-w-6xl mx-auto px-6">
          <div
            ref={stepsReveal.ref}
            className={`mb-14 transition-all duration-700 ${stepsReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
          >
            <p className="text-[0.65rem] tracking-[0.25em] uppercase text-[#888080] mb-3">Proceso</p>
            <h2 className="text-3xl md:text-4xl font-bold">Empieza en tres pasos</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-12 md:gap-8">
            {STEPS.map((step, i) => (
              <div
                key={step.n}
                className={`transition-all duration-700 ${stepsReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
                style={{ transitionDelay: `${i * 110}ms` }}
              >
                <p className="text-6xl font-bold text-[#E0D9CE] mb-4 select-none leading-none">{step.n}</p>
                <h3 className="font-semibold mb-2 text-sm">{step.title}</h3>
                <p className="text-xs text-[#888080] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── QUOTE / VISUAL BREAK ─── */}
      <section className="relative h-[55vh] min-h-[340px] flex items-center justify-center overflow-hidden">
        {/* Granja porcina con cerdos en pastizal — Unsplash */}
        <img
          src="https://images.unsplash.com/photo-1548550023-2bdb3c5beed7?auto=format&fit=crop&w=1920&q=80"
          alt="Cerdos en pastizal"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ filter: "brightness(0.3)" }}
        />
        <div
          ref={quoteReveal.ref}
          className={`relative z-10 max-w-2xl mx-auto px-6 text-center transition-all duration-1000 ${quoteReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}
        >
          <p className="text-2xl md:text-3xl font-light text-white leading-relaxed mb-5">
            "La información correcta, en el momento correcto, cambia cómo gestionas tu granja."
          </p>
          <p className="text-[#C4B49A] text-[0.65rem] tracking-[0.3em] uppercase">
            Greeet · Porcicultura inteligente
          </p>
        </div>
      </section>

      {/* ─── WHY GREEET ─── */}
      <section className="py-24 md:py-32 bg-[#F2EDE5]">
        <div className="max-w-6xl mx-auto px-6">
          <div
            ref={whyReveal.ref}
            className="grid md:grid-cols-2 gap-16 items-center"
          >
            <div className={`transition-all duration-700 ${whyReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
              <p className="text-[0.65rem] tracking-[0.25em] uppercase text-[#888080] mb-3">Por qué Greeet</p>
              <h2 className="text-3xl md:text-4xl font-bold leading-tight mb-6">
                Diseñado para la realidad latinoamericana
              </h2>
              <p className="text-[#666059] leading-relaxed mb-8 text-sm">
                No es un ERP genérico adaptado. Greeet nació específicamente para el ciclo productivo porcino: desde el celo de la madre hasta el despacho al cliente, con la lógica que necesita tu operación.
              </p>
              <ul className="space-y-3">
                {WHY.map((item, i) => (
                  <li
                    key={item}
                    className={`flex items-center gap-3 text-sm transition-all duration-700 ${whyReveal.visible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4"}`}
                    style={{ transitionDelay: `${i * 80 + 200}ms` }}
                  >
                    <Check className="size-4 text-[#2D5016] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Cerdos en granja — Unsplash */}
            <div className={`transition-all duration-700 delay-200 ${whyReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
              <img
                src="https://images.unsplash.com/photo-1561686780-3ecf7a83e70d?auto=format&fit=crop&w=900&q=80"
                alt="Cerdos en granja"
                loading="lazy"
                className="w-full aspect-[4/3] object-cover rounded-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─── CTA FINAL ─── */}
      <section className="py-24 md:py-32 bg-[#0F0E0B]">
        <div
          ref={ctaReveal.ref}
          className={`max-w-xl mx-auto px-6 text-center transition-all duration-700 ${ctaReveal.visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
        >
          <p className="text-[0.65rem] tracking-[0.3em] uppercase text-[#666059] mb-4">Empieza ahora</p>
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4 leading-tight">
            Gestiona tu granja con precisión
          </h2>
          <p className="text-white/45 mb-10 leading-relaxed text-sm">
            Solicita acceso y transforma la operación de tu granja en días, no meses.
          </p>
          <button
            onClick={() => setLoginOpen(true)}
            className="group inline-flex items-center gap-2 bg-white text-[#0F0E0B] px-10 py-4 rounded-full font-semibold text-sm hover:bg-[#FAF8F3] transition-colors"
          >
            Acceder al panel
            <ArrowRight className="size-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-[#E8E2D8] py-10 bg-[#FAF8F3]">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="font-bold tracking-tight text-sm">Greeet</span>
          <p className="text-[0.7rem] text-[#888080] text-center">
            Software de gestión porcina · Bolivia · {new Date().getFullYear()}
          </p>
          <button onClick={() => setLoginOpen(true)} className="text-[0.7rem] text-[#888080] hover:text-[#141210] transition-colors">
            Acceder al panel →
          </button>
        </div>
      </footer>

      {/* ─── LOGIN MODAL ─── */}
      <Dialog open={loginOpen} onOpenChange={setLoginOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-xl tracking-tight">Greeet</DialogTitle>
            <DialogDescription>Acceso al panel administrativo</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="space-y-2">
              <Label htmlFor="m-email">Email</Label>
              <Input id="m-email" type="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} onKeyDown={handleKey}
                placeholder="admin@granja.bo" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-password">Contraseña</Label>
              <Input id="m-password" type="password" autoComplete="current-password"
                value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={handleKey} />
            </div>
            <button
              type="button"
              disabled={login.isPending}
              onClick={() => login.mutate()}
              className="w-full bg-[#141210] text-white py-2.5 rounded-lg text-sm font-medium hover:bg-[#2A2925] disabled:opacity-50 transition-colors"
            >
              {login.isPending ? "Entrando…" : "Entrar"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
