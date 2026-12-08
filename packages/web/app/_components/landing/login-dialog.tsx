"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, Smartphone, Wifi } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Logo, LogoMark } from "@/components/brand/logo";
import { persistAccessToken } from "@/lib/auth-storage";
import { apiFetch } from "@/lib/api";

import { Field } from "./field";

export function LoginDialog({
  open,
  onOpenChange,
  redirectTo,
  onRequestDemo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  redirectTo: string;
  onRequestDemo: () => void;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);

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
      onOpenChange(false);
      router.push(redirectTo || "/dashboard");
      router.refresh();
    },
    onError: (e: Error) => {
      setError(e.message);
      setShake((n) => n + 1);
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError("Completa tu correo y contraseña.");
      setShake((n) => n + 1);
      return;
    }
    login.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="lp gap-0 overflow-hidden rounded-[28px] border-0 bg-white p-0 sm:p-0 shadow-[0_50px_140px_-30px_rgb(21_40_30/0.45)] sm:max-w-[860px] md:grid-cols-[1fr_1.05fr] [&>[data-slot=dialog-close]]:right-5 [&>[data-slot=dialog-close]]:top-5"
      >
        {/* Panel de marca */}
        <div className="relative hidden overflow-hidden bg-[#dcf2e0] p-8 text-[#15281e] md:flex md:flex-col">
          <div className="lp-furrows absolute inset-0" />
          <div className="absolute -bottom-24 -right-20 size-72 rounded-full bg-[#c4e9cc]" />
          <div className="absolute -bottom-10 left-10 size-40 rounded-full bg-[#ebc66b]/40" />

          <div className="relative">
            <Logo size={30} />
          </div>

          <div className="relative mt-auto">
            <div className="lp-float mb-10 w-fit">
              <LogoMark size={92} />
            </div>
            <p className="font-brand text-3xl font-semibold leading-[1.05] tracking-[-0.03em]">
              Tu granja te espera.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#46564c]">
              Partos, lotes, sanidad y ventas — todo sincronizado entre la oficina y el galpón.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-[11px] text-[#15281e]">
              {[
                { icon: ShieldCheck, t: "Acceso por roles" },
                { icon: Smartphone, t: "Misma cuenta en la app" },
                { icon: Wifi, t: "Funciona sin señal" },
              ].map((c) => (
                <span key={c.t} className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1">
                  <c.icon className="size-3 text-[#138a4f]" /> {c.t}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Formulario */}
        <form onSubmit={submit} className="flex flex-col justify-center p-7 sm:p-10">
          <div className="mb-8 md:hidden">
            <Logo size={28} />
          </div>
          <p className="mb-2 text-[13px] font-medium text-[#138a4f]">Panel administrativo</p>
          <DialogTitle className="font-brand text-[28px] font-semibold leading-tight tracking-[-0.03em] text-[#15281e]">
            Inicia sesión
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm text-[#5e6b62]">
            Usa la cuenta que te asignó el administrador de tu granja.
          </DialogDescription>

          <div key={shake} className={`mt-8 space-y-4 ${shake ? "lp-shake" : ""}`}>
            <Field
              id="login-email"
              label="Correo"
              icon={Mail}
              type="email"
              autoComplete="email"
              placeholder="tu@granja.bo"
              value={email}
              onChange={setEmail}
              invalid={!!error}
            />
            <Field
              id="login-password"
              label="Contraseña"
              icon={Lock}
              type={showPass ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={setPassword}
              invalid={!!error}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="grid size-8 place-items-center rounded-lg text-[#5e6b62] transition-colors hover:bg-black/5 hover:text-[#15281e]"
                  aria-label={showPass ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              }
            />
          </div>

          <div className={`grid transition-all duration-300 ${error ? "mt-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <p className="overflow-hidden text-[13px] text-[#c2513b]" role="alert">{error}</p>
          </div>

          <a href="/recuperar" className="mt-3 self-end text-xs font-medium text-[#138a4f] hover:underline">
            ¿Olvidaste tu contraseña?
          </a>

          <button
            type="submit"
            disabled={login.isPending}
            className="lp-shine group mt-7 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#138a4f] text-sm font-semibold text-white transition-all hover:bg-[#0f7442] hover:shadow-[0_12px_30px_-10px_rgb(19_138_79/0.6)] active:scale-[0.98] disabled:opacity-70"
          >
            {login.isPending ? (
              <><Loader2 className="size-4 animate-spin" /> Entrando…</>
            ) : (
              <>Entrar al panel <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></>
            )}
          </button>

          <p className="mt-6 text-center text-[13px] text-[#5e6b62]">
            ¿Tu granja aún no usa Laurë?{" "}
            <button type="button" onClick={onRequestDemo} className="font-semibold text-[#138a4f] underline-offset-4 hover:underline">
              Solicita una demo
            </button>
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
