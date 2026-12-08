"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, readJson } from "@/lib/api";
import { clearAccessToken, persistAccessToken } from "@/lib/auth-storage";

export function ChangePasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");

  const change = useMutation({
    mutationFn: async () => {
      const res = await apiFetch("/auth/me/password", { method: "POST", json: { currentPassword: current, newPassword: next } });
      const session = await readJson<{ accessToken: string }>(res);
      // Las demás sesiones quedan cerradas; esta sigue con el token nuevo.
      persistAccessToken(session.accessToken);
    },
    onSuccess: () => {
      toast.success("Contraseña actualizada. Se cerraron las sesiones en otros dispositivos.");
      setCurrent("");
      setNext("");
      setAgain("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const logoutAll = useMutation({
    mutationFn: async () => readJson<void>(await apiFetch("/auth/logout-all", { method: "POST" })),
    onSuccess: () => {
      clearAccessToken();
      window.location.href = "/?open=login";
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid = current.length > 0 && next.length >= 8 && next === again && next !== current;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contraseña</CardTitle>
        <CardDescription>Usa al menos 8 caracteres y no la repitas en otros sitios.</CardDescription>
      </CardHeader>
      <CardContent className="grid max-w-md gap-3">
        <div className="space-y-1.5">
          <Label>Contraseña actual</Label>
          <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Contraseña nueva</Label>
          <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Repite la nueva</Label>
          <Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          {again.length > 0 && next !== again && <p className="text-xs text-destructive">No coincide.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="w-fit" disabled={!valid || change.isPending} onClick={() => change.mutate()}>
            Cambiar contraseña
          </Button>
          <ConfirmButton
            variant="outline"
            className="w-fit"
            disabled={logoutAll.isPending}
            title="¿Cerrar la sesión en todos tus dispositivos?"
            description="Se cerrará también en este navegador y en la app. Tendrás que volver a iniciar sesión."
            confirmLabel="Cerrar sesiones"
            onConfirm={() => logoutAll.mutate()}
          >
            Cerrar sesión en todos los dispositivos
          </ConfirmButton>
        </div>
      </CardContent>
    </Card>
  );
}
