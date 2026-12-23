"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Building2, CalendarCheck, Check, Loader2, Mail, MapPin, Phone, User } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LogoMark } from "@/components/brand/logo";
import { HERD_SIZE_LABELS, submitDemoRequest } from "@/features/platform/lib/demo-requests";

import { Field } from "./field";

const DEPARTMENTS = ["Santa Cruz", "Cochabamba", "La Paz", "Tarija", "Chuquisaca", "Beni", "Oruro", "Potosí", "Pando"];

const EMPTY = { name: "", phone: "", email: "", farmName: "", city: "", herdSize: "", message: "", website: "" };

export function DemoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const set = (k: keyof typeof EMPTY) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const send = useMutation({
    mutationFn: () =>
      submitDemoRequest({
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        farmName: form.farmName.trim(),
        city: form.city.trim() || undefined,
        herdSize: form.herdSize || undefined,
        message: form.message.trim() || undefined,
        website: form.website || undefined,
      }),
    onError: (e: Error) => {
      setError(e.message === "Invalid input" ? "Revisa los datos: algún campo no es válido." : e.message);
      setShake((n) => n + 1);
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const missing =
      form.name.trim().length < 2 || form.farmName.trim().length < 2 || form.phone.replace(/\D/g, "").length < 7 || !/^\S+@\S+\.\S+$/.test(form.email.trim());
    if (missing) {
      setError("Completa nombre, granja, celular y un correo válido.");
      setShake((n) => n + 1);
      return;
    }
    send.mutate();
  };

  const close = (o: boolean) => {
    onOpenChange(o);
    // Al cerrar tras enviar, el siguiente visitante ve el formulario limpio.
    if (!o && send.isSuccess) {
      setTimeout(() => {
        setForm(EMPTY);
        send.reset();
      }, 300);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="lp max-h-[calc(100svh-2rem)] gap-0 overflow-y-auto rounded-[28px] border-0 bg-white p-0 sm:max-w-[620px] sm:p-0 [&>[data-slot=dialog-close]]:right-5 [&>[data-slot=dialog-close]]:top-5">
        {send.isSuccess ? (
          <div className="flex flex-col items-center px-8 py-14 text-center">
            <span className="lp-pop grid size-20 place-items-center rounded-full bg-[#dfe7f8] text-[#1d3f94]">
              <Check className="size-9" strokeWidth={2.5} />
            </span>
            <DialogTitle className="mt-6 font-brand text-3xl font-semibold tracking-[-0.03em] text-[#12264f]">
              ¡Solicitud recibida!
            </DialogTitle>
            <DialogDescription className="mt-3 max-w-sm text-[15px] leading-relaxed text-[#5a6480]">
              Gracias, {form.name.split(" ")[0]}. Te contactaremos al <b className="text-[#12264f]">{form.phone}</b> para coordinar la demo de{" "}
              <b className="text-[#12264f]">{form.farmName}</b>.
            </DialogDescription>
            <button
              onClick={() => close(false)}
              className="mt-8 h-12 rounded-xl bg-[#1d3f94] px-8 text-sm font-semibold text-white transition-colors hover:bg-[#152f70]"
            >
              Listo
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="p-7 sm:p-9">
            <div className="flex items-center gap-3">
              <LogoMark size={40} tone="dark" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef3fd] px-3 py-1 text-[12px] font-medium text-[#1d3f94]">
                <CalendarCheck className="size-3.5" /> Demo personalizada · sin costo
              </span>
            </div>
            <DialogTitle className="mt-6 font-brand text-[30px] font-semibold leading-[1.05] tracking-[-0.03em] text-[#12264f]">
              Mira Dehesa funcionando con tu granja
            </DialogTitle>
            <DialogDescription className="mt-2 text-[15px] leading-relaxed text-[#5a6480]">
              Déjanos tus datos y te contactamos para mostrarte el sistema con el flujo de tu granja.
            </DialogDescription>

            <div key={shake} className={`mt-7 grid gap-4 sm:grid-cols-2 ${shake ? "lp-shake" : ""}`}>
              <Field id="demo-name" label="Tu nombre" icon={User} autoComplete="name" placeholder="Juan Pérez" value={form.name} onChange={set("name")} />
              <Field id="demo-phone" label="Celular / WhatsApp" icon={Phone} type="tel" autoComplete="tel" placeholder="7xx xxxxx" value={form.phone} onChange={set("phone")} />
              <Field id="demo-email" label="Correo" icon={Mail} type="email" autoComplete="email" placeholder="tu@correo.com" value={form.email} onChange={set("email")} />
              <Field id="demo-farm" label="Nombre de la granja" icon={Building2} placeholder="Granja San José" value={form.farmName} onChange={set("farmName")} />
              <div className="sm:col-span-2">
                <Field id="demo-city" label="Departamento o ciudad" icon={MapPin} list="demo-cities" placeholder="Santa Cruz" hint="Opcional" value={form.city} onChange={set("city")} />
                <datalist id="demo-cities">
                  {DEPARTMENTS.map((d) => <option key={d} value={d} />)}
                </datalist>
              </div>
            </div>

            <fieldset className="mt-5">
              <legend className="mb-2 text-[13px] font-medium text-[#12264f]">
                ¿Cuántas madres tiene tu granja? <span className="text-[11px] font-normal text-[#8890a3]">Opcional</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {Object.entries(HERD_SIZE_LABELS).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => set("herdSize")(form.herdSize === k ? "" : k)}
                    className={`rounded-lg border px-4 py-2 text-[13px] transition-all ${
                      form.herdSize === k
                        ? "border-[#1d3f94] bg-[#1d3f94] text-white"
                        : "border-[#dfe3ed] bg-white text-[#12264f] hover:border-[#1d3f94]/40"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <label htmlFor="demo-message" className="mt-5 block">
              <span className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-[#12264f]">
                ¿Algo que quieras ver en la demo? <span className="text-[11px] font-normal text-[#8890a3]">Opcional</span>
              </span>
              <textarea
                id="demo-message"
                rows={3}
                value={form.message}
                onChange={(e) => set("message")(e.target.value)}
                placeholder="Ej. Llevamos todo en cuaderno y queremos controlar partos y ventas."
                className="w-full resize-none rounded-xl border border-[#dfe3ed] bg-white px-3.5 py-3 text-sm text-[#12264f] outline-none transition-all placeholder:text-[#a0a7b8] focus:border-[#1d3f94] focus:shadow-[0_0_0_4px_rgb(29_63_148/0.12)]"
              />
            </label>

            {/* Trampa para bots: oculto a personas y lectores de pantalla */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              value={form.website}
              onChange={(e) => set("website")(e.target.value)}
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
            />

            <div className={`grid transition-all duration-300 ${error ? "mt-4 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <p className="overflow-hidden text-[13px] text-[#c2513b]" role="alert">{error}</p>
            </div>

            <button
              type="submit"
              disabled={send.isPending}
              className="lp-shine group mt-6 inline-flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#1d3f94] py-3.5 text-[15px] font-semibold text-white transition-all hover:bg-[#152f70] hover:shadow-[0_14px_30px_-12px_rgb(29_63_148/0.6)] active:scale-[0.99] disabled:opacity-70"
            >
              {send.isPending ? (
                <><Loader2 className="size-4 animate-spin" /> Enviando…</>
              ) : (
                <>Solicitar mi demo <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></>
              )}
            </button>
            <p className="mt-3 text-center text-[12px] text-[#8890a3]">Solo usamos tus datos para contactarte sobre la demo.</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
