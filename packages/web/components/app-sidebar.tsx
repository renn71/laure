"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Layers,
  Grid3X3,
  ClipboardList,
  BookOpen,
  Archive,
  Users,
  LogOut,
  Sun,
  Moon,
  Heart,
  ChevronRight,
  Monitor,
  Package,
  ShoppingCart,
  Truck,
  Scale,
  Wallet,
  BarChart3,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { type LucideIcon } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { getFarmStats } from "@/features/stats/lib/api";

type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  key: string;
  group?: string;
};

const infraSubNav = [
  { title: "Ambientes", url: "/infraestructura/ambientes", icon: Layers },
  { title: "Galpones", url: "/infraestructura/galpones", icon: Building2 },
  { title: "Jaulas", url: "/infraestructura/jaulas", icon: Grid3X3 },
] as const;

const allNav: NavItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, key: "dashboard" },
  { title: "Infraestructura", url: "/infraestructura/ambientes", icon: Building2, key: "infrastructure", group: "gestion" },
  { title: "Animales", url: "/animales", icon: Heart, key: "animals", group: "gestion" },
  { title: "Verracos", url: "/animales/verracos", icon: Heart, key: "boars", group: "gestion" },
  { title: "Lotes", url: "/lotes", icon: Package, key: "batches", group: "gestion" },
  { title: "Monitor", url: "/monitor", icon: Monitor, key: "monitor", group: "gestion" },
  { title: "Observaciones", url: "/observaciones", icon: ClipboardList, key: "observations", group: "gestion" },
  { title: "Medicina", url: "/medicina", icon: BookOpen, key: "medicine", group: "salud" },
  { title: "Historial tratamientos", url: "/medicina/historial", icon: BookOpen, key: "treatment-history", group: "salud" },
  { title: "Almacén", url: "/almacen", icon: Archive, key: "warehouse", group: "inventario" },
  { title: "Clientes", url: "/clientes", icon: ShoppingCart, key: "customers", group: "ventas" },
  { title: "Pedidos venta", url: "/ventas/pedidos", icon: ShoppingCart, key: "sales-orders", group: "ventas" },
  { title: "Despachos", url: "/ventas/despachos", icon: Truck, key: "dispatch", group: "ventas" },
  { title: "Liquidaciones", url: "/ventas/liquidaciones", icon: Scale, key: "settlements", group: "ventas" },
  { title: "Cobros", url: "/ventas/cobros", icon: Wallet, key: "receivables", group: "ventas" },
  { title: "Reportes margen", url: "/reportes", icon: BarChart3, key: "reports", group: "ventas" },
  { title: "Usuarios", url: "/users", icon: Users, key: "admin", group: "admin" },
];

const ROLE_KEYS: Record<string, string[]> = {
  FARM_ADMIN: ["dashboard", "infrastructure", "animals", "boars", "batches", "monitor", "observations", "medicine", "treatment-history", "warehouse", "customers", "sales-orders", "dispatch", "settlements", "receivables", "reports", "admin"],
  CARETAKER: ["dashboard", "animals", "boars", "batches", "monitor", "observations", "infrastructure"],
  VETERINARIAN: ["dashboard", "animals", "boars", "batches", "observations", "medicine", "treatment-history"],
  SECURITY: ["dashboard"],
  WAREHOUSE: ["dashboard", "warehouse", "medicine"],
};

function getNavForRole(role: string, isPlatformAdmin: boolean): NavItem[] {
  if (isPlatformAdmin) return allNav;
  const allowed = ROLE_KEYS[role] ?? ["dashboard"];
  return allNav.filter((item) => allowed.includes(item.key));
}

export function AppSidebar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { user, logout } = useAuth();
  const { isMobile, setOpenMobile, state: sidebarState } = useSidebar();

  const activeMembership = user?.memberships.find(
    (m) => m.farmId === user.activeFarmId
  );
  const userRole = activeMembership?.role ?? "";
  const isPlatformAdmin = !!user?.platformLevel;

  const nav = getNavForRole(userRole, isPlatformAdmin);
  const isInfraActive = pathname.startsWith("/infraestructura");

  const activeFarmId = user?.activeFarmId ?? "";
  const { data: stats } = useQuery({
    queryKey: ["stats", activeFarmId],
    queryFn: () => getFarmStats(activeFarmId),
    enabled: !!activeFarmId,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const unreadAlerts = stats?.alerts.unread ?? 0;

  const groups = {
    main: nav.filter((i) => !i.group),
    gestion: nav.filter((i) => i.group === "gestion"),
    salud: nav.filter((i) => i.group === "salud"),
    inventario: nav.filter((i) => i.group === "inventario"),
    ventas: nav.filter((i) => i.group === "ventas"),
    admin: nav.filter((i) => i.group === "admin"),
  };

  const hasInfra = nav.some((i) => i.key === "infrastructure");

  function handleClick() {
    if (isMobile) setOpenMobile(false);
  }

  function renderItem(item: NavItem) {
    if (item.key === "infrastructure") {
      return (
        <SidebarMenuItem key="infrastructure">
          <SidebarMenuButton
            asChild
            isActive={isInfraActive}
            tooltip="Infraestructura"
          >
            <Link href="/infraestructura/ambientes" onClick={handleClick}>
              <Building2 className="h-4 w-4" />
              <span>Infraestructura</span>
            </Link>
          </SidebarMenuButton>
          <SidebarMenuSub>
            {infraSubNav.map((sub) => (
              <SidebarMenuSubItem key={sub.url}>
                <SidebarMenuSubButton
                  asChild
                  isActive={pathname === sub.url || pathname.startsWith(sub.url + "/")}
                >
                  <Link href={sub.url} onClick={handleClick}>
                    <sub.icon className="h-3.5 w-3.5" />
                    {sub.title}
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </SidebarMenuItem>
      );
    }

    const isActive =
      pathname === item.url || pathname.startsWith(item.url + "/");
    return (
      <SidebarMenuItem key={item.key}>
        <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
          <Link href={item.url} onClick={handleClick}>
            <item.icon className="h-4 w-4" />
            <span className="flex-1">{item.title}</span>
            {item.key === "monitor" && unreadAlerts > 0 && (
              <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
                {unreadAlerts > 99 ? "99+" : unreadAlerts}
              </span>
            )}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link
          href="/dashboard"
          className="flex items-center justify-center px-2 mt-4 min-h-9"
        >
          <span className="text-xl font-bold">
            {sidebarState === "collapsed" ? "G" : "Greeet"}
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {groups.main.length > 0 && (
          <SidebarGroup>
            <SidebarGroupContent className="mt-4">
              <SidebarMenu>{groups.main.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groups.gestion.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Gestión</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{groups.gestion.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groups.salud.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Salud</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{groups.salud.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groups.inventario.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Inventario</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{groups.inventario.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groups.ventas.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Ventas</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{groups.ventas.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groups.admin.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Administración</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{groups.admin.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={toggleTheme}
              tooltip={mounted && theme === "dark" ? "Modo claro" : "Modo oscuro"}
              className="cursor-pointer"
            >
              {mounted && theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
              <span>{mounted && theme === "dark" ? "Modo claro" : "Modo oscuro"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarMenuItem>
            {user && sidebarState !== "collapsed" && (
              <>
                <Separator className="my-1" />
                <div className="px-2 py-1">
                  <p className="text-xs font-medium truncate">
                    {`${user.firstName} ${user.lastName}`.trim() || user.email}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {activeMembership
                      ? activeMembership.role.replace(/_/g, " ").toLowerCase()
                      : user.email}
                    {user.activeFarm ? ` · ${user.activeFarm.name}` : ""}
                  </p>
                </div>
                <Separator className="my-1" />
              </>
            )}
            <SidebarMenuButton
              onClick={logout}
              tooltip="Cerrar Sesión"
              className="cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Cerrar Sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
