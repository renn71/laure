import type { MeResponse } from "@/features/auth/types";

/** ¿El usuario tiene el permiso en su granja activa? (superadmin = sí; los permisos vienen de /auth/me). */
export function canMe(me: MeResponse | null | undefined, permission: string): boolean {
  if (!me) return false;
  return me.platformLevel === "superadmin" || !!me.access?.permissions.includes(permission);
}
