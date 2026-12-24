"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronsUpDown, LogOut, UserRound } from "lucide-react";

import { ConfirmDialog } from "@/components/ds";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/use-auth";

/** Bloque del usuario al pie del sidebar: abre un menú con el perfil y el cierre de sesión. */
export function SidebarUserMenu() {
  const { user, logout } = useAuth();
  const { isMobile, setOpenMobile } = useSidebar();
  const [confirmLogout, setConfirmLogout] = useState(false);

  const displayName = user ? `${user.firstName} ${user.lastName}`.trim() || user.email : "";
  const initials = displayName.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase();
  const roles = user?.platformLevel === "superadmin"
    ? "Superadmin"
    : (user?.access?.roles ?? []).map((r) => r.name).join(", ");

  const avatar = (size: string) => (
    <div className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-[11px] font-semibold text-sidebar-primary-foreground`}>
      {initials || "?"}
    </div>
  );

  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton
            size="lg"
            tooltip={displayName || "Usuario"}
            className="h-auto cursor-pointer py-2"
          >
            {avatar("size-8")}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] font-medium leading-tight text-sidebar-accent-foreground">
                {displayName || "Usuario"}
              </span>
              <span className="truncate mt-0.5 text-[11.5px] leading-tight opacity-80">{roles || user?.email || ""}</span>
            </div>
            <ChevronsUpDown className="size-3.5 opacity-40 group-data-[collapsible=icon]:hidden" />
          </SidebarMenuButton>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          side={isMobile ? "top" : "right"}
          align="end"
          sideOffset={8}
          className="w-64 rounded-xl p-1.5"
        >
          <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 font-normal">
            {avatar("size-9")}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{displayName || "Usuario"}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              {user?.activeFarm && (
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{user.activeFarm.name}</p>
              )}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className="cursor-pointer gap-2 py-2">
            <Link href="/perfil" onClick={() => isMobile && setOpenMobile(false)}>
              <UserRound className="size-4" /> Ver perfil
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer gap-2 py-2 text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:text-destructive"
            onSelect={() => setConfirmLogout(true)}
          >
            <LogOut className="size-4" /> Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {confirmLogout && (
        <ConfirmDialog
          title="¿Cerrar sesión?"
          description="Vas a salir de tu cuenta en este navegador. Para volver a entrar necesitarás tu correo y contraseña."
          confirmLabel="Cerrar sesión"
          onConfirm={logout}
          onClose={() => setConfirmLogout(false)}
        />
      )}
    </SidebarMenuItem>
  );
}
