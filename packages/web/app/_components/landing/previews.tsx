import {
  Bell, Boxes, CalendarHeart, ClipboardList, Home, LayoutDashboard, PiggyBank, Plus, Scale,
  ShoppingCart, Stethoscope, Syringe, Truck, Warehouse, Wifi, WifiOff,
} from "lucide-react";

import { LogoMark } from "@/components/brand/logo";

/* Previews simplificados del panel web y la app móvil. Datos de ejemplo. */

const NAV = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: PiggyBank, label: "Animales" },
  { icon: Boxes, label: "Lotes" },
  { icon: Stethoscope, label: "Sanidad" },
  { icon: Warehouse, label: "Almacén" },
  { icon: ShoppingCart, label: "Ventas" },
];

const KPIS = [
  { label: "Madres activas", value: "248", delta: "+6", tone: "#f0583a" },
  { label: "Partos esta semana", value: "14", delta: "3 hoy", tone: "#ff8f7a" },
  { label: "Lechones al destete", value: "11.4", delta: "/camada", tone: "#f0583a" },
  { label: "Conversión (ICA)", value: "2.61", delta: "−0.08", tone: "#f0583a" },
];

const BARS = [42, 58, 51, 66, 72, 61, 78, 84, 70, 88, 92, 86];

const ROWS = [
  { lote: "L-08", fase: "Engorde", cerdos: 42, peso: "98.4 kg", estado: "Listo venta", tone: "bg-[#e8effc] text-[#1d3f94]" },
  { lote: "L-09", fase: "Recría", cerdos: 38, peso: "31.2 kg", estado: "En curso", tone: "bg-[#eef3ff] text-[#3554b7]" },
  { lote: "L-10", fase: "Destete", cerdos: 51, peso: "7.8 kg", estado: "Vacuna hoy", tone: "bg-[#fff0ec] text-[#c2513b]" },
];

export function WebPreview() {
  return (
    <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_40px_120px_-30px_rgb(9_18_40/0.55)]">
      {/* chrome */}
      <div className="flex items-center gap-3 border-b border-black/5 bg-[#f3f5fa] px-4 py-2.5">
        <div className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-[#ff6b5e]" />
          <span className="size-2.5 rounded-full bg-[#ffbd2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </div>
        <div className="mx-auto flex w-full max-w-xs items-center justify-center gap-1.5 rounded-md bg-white px-3 py-1 text-[10px] text-[#5f6880]">
          <span className="size-1.5 rounded-full bg-[#f0583a]" /> dehesa · dashboard
        </div>
      </div>

      <div className="flex h-[400px] text-[#0f1a33] sm:h-[460px]">
        {/* sidebar */}
        <aside className="hidden w-44 shrink-0 flex-col gap-1 bg-[#101d3c] p-3 text-white/60 sm:flex">
          <div className="mb-3 flex items-center gap-2 px-1">
            <LogoMark size={22} tone="light" />
            <div className="leading-tight">
              <p className="text-[11px] font-semibold text-white">Dehesa</p>
              <p className="text-[9px] text-white/40">Granja El Sauce</p>
            </div>
          </div>
          {NAV.map((n) => (
            <div
              key={n.label}
              className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px] ${n.active ? "bg-white/10 text-white" : ""}`}
            >
              <n.icon className="size-3.5" /> {n.label}
            </div>
          ))}
        </aside>

        {/* main */}
        <div className="min-w-0 flex-1 space-y-3 overflow-hidden bg-[#fafbfd] p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-[#5f6880]">Jueves, 23 de octubre</p>
              <p className="font-brand text-base font-semibold tracking-tight">Buen día, Carla</p>
            </div>
            <div className="relative grid size-7 place-items-center rounded-full border border-black/5 bg-white">
              <Bell className="size-3.5" />
              <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-[#ff8f7a]" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {KPIS.map((k, i) => (
              <div key={k.label} className="rounded-lg border border-black/5 bg-white p-2.5">
                <p className="truncate text-[9px] text-[#5f6880]">{k.label}</p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-brand text-lg font-semibold tracking-tight">{k.value}</span>
                  <span className="text-[9px] font-medium" style={{ color: k.tone }}>{k.delta}</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-black/5">
                  <div className="h-full rounded-full" style={{ width: `${55 + i * 11}%`, background: k.tone }} />
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-2 lg:grid-cols-[1.4fr_1fr]">
            <div className="rounded-lg border border-black/5 bg-white p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[10px] font-semibold">Producción mensual · lechones destetados</p>
                <span className="rounded bg-[#e8effc] px-1.5 py-0.5 text-[9px] text-[#1d3f94]">+12%</span>
              </div>
              <div className="flex h-24 items-end gap-1.5">
                {BARS.map((b, i) => (
                  <div
                    key={i}
                    className="lp-bar flex-1 rounded-t-[3px]"
                    style={{
                      height: `${b}%`,
                      background: i === BARS.length - 2 ? "#f0583a" : "#dde5f5",
                      ["--d" as string]: `${i * 50}ms`,
                    }}
                  />
                ))}
              </div>
            </div>
            <div className="hidden rounded-lg border border-black/5 bg-white p-3 lg:block">
              <p className="mb-2 text-[10px] font-semibold">Próximos eventos</p>
              {[
                { icon: CalendarHeart, t: "Parto · Madre 07", s: "Hoy · Maternidad J-02", c: "#ff8f7a" },
                { icon: Syringe, t: "Vacuna Mycoplasma", s: "Mañana · Lote L-10", c: "#f0583a" },
                { icon: Truck, t: "Despacho pedido #128", s: "Vie · 20 cerdos", c: "#3554b7" },
              ].map((e) => (
                <div key={e.t} className="flex items-center gap-2 border-t border-black/5 py-1.5 first:border-0">
                  <span className="grid size-6 place-items-center rounded-md" style={{ background: `${e.c}22`, color: e.c }}>
                    <e.icon className="size-3" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-medium">{e.t}</p>
                    <p className="truncate text-[9px] text-[#5f6880]">{e.s}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-black/5 bg-white">
            <div className="grid grid-cols-5 border-b border-black/5 px-3 py-1.5 text-[9px] uppercase tracking-wide text-[#5f6880]">
              <span>Lote</span><span>Fase</span><span>Cerdos</span><span>Peso prom.</span><span>Estado</span>
            </div>
            {ROWS.map((r) => (
              <div key={r.lote} className="grid grid-cols-5 items-center px-3 py-1.5 text-[10px]">
                <span className="font-semibold">{r.lote}</span>
                <span>{r.fase}</span>
                <span>{r.cerdos}</span>
                <span>{r.peso}</span>
                <span className={`w-fit rounded-full px-1.5 py-0.5 text-[9px] ${r.tone}`}>{r.estado}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PhonePreview({ offline = false }: { offline?: boolean }) {
  return (
    <div className="w-[230px] rounded-[42px] bg-[#0b1020] p-2.5 shadow-[0_40px_90px_-20px_rgb(9_18_40/0.7)] ring-1 ring-white/10">
      <div className="relative h-[470px] overflow-hidden rounded-[34px] bg-[#f5f7fb] text-[#0f1a33]">
        {/* dynamic island */}
        <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-black" />
        <div className="flex items-center justify-between px-6 pb-2 pt-3 text-[9px] font-semibold">
          <span>9:41</span>
          {offline ? <WifiOff className="size-3" /> : <Wifi className="size-3" />}
        </div>

        <div className="space-y-3 px-4">
          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="text-[9px] text-[#5f6880]">Galpón Norte · Turno mañana</p>
              <p className="font-brand text-[15px] font-semibold tracking-tight">Hola, Don Ramiro</p>
            </div>
            <LogoMark size={26} tone="dark" />
          </div>

          <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[9px] ${offline ? "bg-[#fff3d6] text-[#8a5a00]" : "bg-[#e8effc] text-[#1d3f94]"}`}>
            {offline ? <WifiOff className="size-3" /> : <Wifi className="size-3" />}
            {offline ? "Sin señal · 5 registros en cola" : "Sincronizado hace 1 min"}
          </div>

          <div className="rounded-2xl bg-[#0d1b3a] p-3 text-white">
            <p className="text-[9px] text-white/50">Tareas de hoy</p>
            <div className="mt-1 flex items-end justify-between">
              <p className="font-brand text-2xl font-semibold">6<span className="text-sm text-white/40">/9</span></p>
              <span className="rounded-full bg-[#ffb199] px-2 py-0.5 text-[9px] font-semibold text-[#0d1b3a]">67%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#f0583a] to-[#ffb199]" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { icon: CalendarHeart, l: "Parto", c: "#ff8f7a" },
              { icon: Scale, l: "Pesaje", c: "#f0583a" },
              { icon: Syringe, l: "Sanidad", c: "#3554b7" },
            ].map((a) => (
              <div key={a.l} className="flex flex-col items-center gap-1 rounded-xl bg-white py-2.5 shadow-sm">
                <span className="grid size-7 place-items-center rounded-lg" style={{ background: `${a.c}22`, color: a.c }}>
                  <a.icon className="size-3.5" />
                </span>
                <span className="text-[9px] font-medium">{a.l}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            {[
              { t: "Madre 07 parió · 12 vivos", s: "Hace 8 min · J-02", dot: "#ff8f7a" },
              { t: "Lote L-10 vacunado", s: "Hace 32 min · 51 cerdos", dot: "#f0583a" },
              { t: "Consumo alimento 340 kg", s: "Hace 1 h · Engorde A", dot: "#b9a14f" },
            ].map((r) => (
              <div key={r.t} className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-2 shadow-sm">
                <span className="size-1.5 shrink-0 rounded-full" style={{ background: r.dot }} />
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-medium">{r.t}</p>
                  <p className="text-[8.5px] text-[#5f6880]">{r.s}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAB + tab bar */}
        <div className="absolute bottom-14 right-4 grid size-10 place-items-center rounded-2xl bg-[#f0583a] text-white shadow-lg">
          <Plus className="size-5" />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex justify-around border-t border-black/5 bg-white/90 px-4 pb-4 pt-2 text-[#5f6880] backdrop-blur">
          <Home className="size-4 text-[#0d1b3a]" />
          <ClipboardList className="size-4" />
          <PiggyBank className="size-4" />
          <Bell className="size-4" />
        </div>
      </div>
    </div>
  );
}
