"use client";

import { Suspense, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";

import { AuthShell } from "@/app/_components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, readJson } from "@/lib/api";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const save = useMutation({
    mutationFn: async () => readJson(await apiFetch("/auth/reset-password", { method: "POST", json: { token, password } })),
  });

  if (!token) return <p className="text-sm">El enlace no es válido. Pide uno nuevo desde «¿Olvidaste tu contraseña?».</p>;
  if (save.isSuccess) return <p className="text-sm">Contraseña actualizada. Ya puedes iniciar sesión.</p>;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="password">Nueva contraseña (mínimo 8, no solo números)</Label>
        <Input id="password" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repeat">Repetir contraseña</Label>
        <Input id="repeat" type="password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} />
      </div>
      {save.error ? <p className="text-sm text-destructive">{(save.error as Error).message}</p> : null}
      <Button type="submit" className="w-full" disabled={save.isPending || password.length < 8 || password !== repeat}>
        Guardar contraseña
      </Button>
    </form>
  );
}

export default function Page() {
  return (
    <AuthShell title="Nueva contraseña">
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
