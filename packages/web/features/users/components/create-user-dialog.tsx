"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RolePicker } from "@/features/access/components/role-picker";
import { apiFetch } from "@/lib/api";
import type { UsersCrudScope } from "@/features/users/lib/paths";
import { usersCollectionPath } from "@/features/users/lib/paths";

export function CreateUserDialog({
  farmId,
  scope,
  children,
}: {
  farmId: string;
  scope: UsersCrudScope;
  children: React.ReactNode;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);

  const createUser = useMutation({
    mutationFn: async () => {
      const res = await apiFetch(usersCollectionPath(scope, farmId), {
        method: "POST",
        json: { email, password, firstName, lastName, roleIds },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? j.message ?? "No se pudo crear el usuario");
      }
      return res.json();
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["farmMemberships", scope, farmId] });
      await qc.invalidateQueries({ queryKey: ["access", "roles"] });
      toast.success("Usuario creado");
      setOpen(false);
      setEmail("");
      setPassword("");
      setFirstName("");
      setLastName("");
      setRoleIds([]);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nuevo usuario</DialogTitle>
          <DialogDescription>Se crea en esta granja con los roles que elijas.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="text-base md:text-sm" />
          </div>
          <div className="space-y-2">
            <Label>Contraseña (mínimo 8, no solo números)</Label>
            <Input value={password} type="password" onChange={(e) => setPassword(e.target.value)} className="text-base md:text-sm" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Nombre</Label>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="text-base md:text-sm" />
            </div>
            <div className="space-y-2">
              <Label>Apellido</Label>
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} className="text-base md:text-sm" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Roles / puestos</Label>
            <RolePicker farmId={farmId} scope={scope} value={roleIds} onChange={setRoleIds} />
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button type="button" disabled={createUser.isPending || roleIds.length === 0 || password.length < 8} onClick={() => createUser.mutate()}>
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
