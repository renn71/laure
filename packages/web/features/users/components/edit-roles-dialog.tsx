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
} from "@/components/ui/dialog";
import { RolePicker } from "@/features/access/components/role-picker";
import { apiFetch } from "@/lib/api";
import { farmMembershipPath, type UsersCrudScope } from "@/features/users/lib/paths";

/** Cambia los roles/puestos de un usuario de la granja. */
export function EditRolesDialog({
  farmId,
  scope,
  membershipId,
  userName,
  initialRoleIds,
  onClose,
}: {
  farmId: string;
  scope: UsersCrudScope;
  membershipId: string;
  userName: string;
  initialRoleIds: string[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [roleIds, setRoleIds] = useState(initialRoleIds);

  const save = useMutation({
    mutationFn: async () => {
      const res = await apiFetch(farmMembershipPath(scope, farmId, membershipId), { method: "PATCH", json: { roleIds } });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.message ?? j.error ?? "No se pudieron cambiar los roles");
      }
      return res.json();
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["farmMemberships", scope, farmId] });
      await qc.invalidateQueries({ queryKey: ["access", "roles"] });
      await qc.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success("Roles actualizados");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Roles de {userName}</DialogTitle>
          <DialogDescription>Los permisos son la suma de los roles elegidos.</DialogDescription>
        </DialogHeader>
        <RolePicker farmId={farmId} scope={scope} value={roleIds} onChange={setRoleIds} />
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" disabled={save.isPending || roleIds.length === 0} onClick={() => save.mutate()}>
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
