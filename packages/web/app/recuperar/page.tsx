"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { AuthShell } from "@/app/_components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, readJson } from "@/lib/api";

export default function Page() {
  const [email, setEmail] = useState("");
  const send = useMutation({
    mutationFn: async () => readJson(await apiFetch("/auth/forgot-password", { method: "POST", json: { email } })),
  });

  return (
    <AuthShell title="Recuperar contraseña">
      {send.isSuccess ? (
        <p className="text-sm">Si ese correo tiene una cuenta, te enviamos un enlace para crear una nueva contraseña. Revisa también el correo no deseado.</p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="email">Correo</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {send.error ? <p className="text-sm text-destructive">{(send.error as Error).message}</p> : null}
          <Button type="submit" className="w-full" disabled={send.isPending}>Enviar enlace</Button>
        </form>
      )}
    </AuthShell>
  );
}
