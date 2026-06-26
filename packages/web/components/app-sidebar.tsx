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
  Heart,
  ChevronRight,
  Monitor,
  Package,
  ShoppingCart,
  Truck,
  Scale,
  Wallet,
  BarChart3,
  Zap,
  HelpCircle,
  Send,
  ChevronsUpDown,
  Settings,
} from "lucide-react";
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
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useAuth } from "@/hooks/use-auth";

type SubNavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  key: string;
};

type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  key: string;
  group?: string;
  children?: SubNavItem[];
};

const allNav: NavItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, key: "dashboard" },
  { title: "Monitor", url: "/monitor", icon: Monitor, key: "monitor" },

  {
    title: "Ganado",
    url: "/animales",
    icon: Heart,
    key: "animals",
    group: "produccion",
    children: [
      { title: "Madres", url: "/animales", icon: Heart, key: "animals-mothers" },
      { title: "Verracos", url: "/animales/verracos", icon: Heart, key: "boars" },
    ],
  },
  { title: "Lotes", url: "/lotes", icon: Package, key: "batches", group: "produccion" },
  { title: "Observaciones", url: "/observaciones", icon: ClipboardList, key: "observations", group: "produccion" },

  {
    title: "Medicina",
    url: "/medicina",
    icon: BookOpen,
    key: "medicine",
    group: "salud",
    children: [
      { title: "Consultas", url: "/medicina", icon: BookOpen, key: "medicine-main" },
      { title: "Historial", url: "/medicina/historial", icon: ClipboardList, key: "treatment-history" },
    ],
  },

  { title: "Almacén", url: "/almacen", icon: Archive, key: "warehouse", group: "comercial" },
  {
    title: "Ventas",
    url: "/ventas/pedidos",
    icon: ShoppingCart,
    key: "sales",
    group: "comercial",
    children: [
      { title: "Clientes", url: "/clientes", icon: Users, key: "customers" },
      { title: "Pedidos", url: "/ventas/pedidos", icon: ShoppingCart, key: "sales-orders" },
      { title: "Despachos", url: "/ventas/despachos", icon: Truck, key: "dispatch" },
      { title: "Liquidaciones", url: "/ventas/liquidaciones", icon: Scale, key: "settlements" },
      { title: "Cobros", url: "/ventas/cobros", icon: Wallet, key: "receivables" },
      { title: "Reportes", url: "/reportes", icon: BarChart3, key: "reports" },
    ],
  },

  { title: "Configuración", url: "/configuracion", icon: Settings, key: "configuracion", group: "config" },
];

const ROLE_KEYS: Record<string, string[]> = {
  FARM_ADMIN: ["dashboard", "monitor", "animals", "batches", "observations", "medicine", "warehouse", "sales", "configuracion"],
  CARETAKER: ["dashboard", "monitor", "animals", "batches", "observations"],
  VETERINARIAN: ["dashboard", "animals", "batches", "observations", "medicine"],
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
  const { user, logout } = useAuth();
  const { isMobile, setOpenMobile, state: sidebarState } = useSidebar();

  const activeMembership = user?.memberships.find((m) => m.farmId === user.activeFarmId);
  const userRole = activeMembership?.role ?? "";
  const isPlatformAdmin = !!user?.platformLevel;
  const isCollapsed = sidebarState === "collapsed";

  const nav = getNavForRole(userRole, isPlatformAdmin);

  const groups = {
    main: nav.filter((i) => !i.group),
    produccion: nav.filter((i) => i.group === "produccion"),
    salud: nav.filter((i) => i.group === "salud"),
    comercial: nav.filter((i) => i.group === "comercial"),
    config: nav.filter((i) => i.group === "config"),
  };

  const displayName = user ? `${user.firstName} ${user.lastName}`.trim() || user.email : "";
  const initials = displayName.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase();

  function handleClick() {
    if (isMobile) setOpenMobile(false);
  }

  function isChildActive(childUrl: string, siblings: SubNavItem[]): boolean {
    if (pathname === childUrl) return true;
    if (!pathname.startsWith(childUrl + "/")) return false;
    // Si un sibling tiene una URL más específica que también coincide, este no está activo
    return !siblings.some(
      (s) => s.url !== childUrl && pathname.startsWith(s.url)
    );
  }

  function isAnyChildActive(item: NavItem) {
    if (!item.children) return false;
    return item.children.some((c) => isChildActive(c.url, item.children!));
  }

  function renderItem(item: NavItem) {
    if (item.children) {
      const childActive = isAnyChildActive(item);
      return (
        <Collapsible key={item.key} asChild defaultOpen={childActive} className="group/collapsible">
          <SidebarMenuItem>
            <CollapsibleTrigger asChild>
              <SidebarMenuButton isActive={childActive} tooltip={item.title}>
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{item.title}</span>
                <span className="group-data-[collapsible=icon]:hidden">
                  <ChevronRight className="h-3.5 w-3.5 opacity-40 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                </span>
              </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarMenuSub>
                {item.children.map((child) => (
                  <SidebarMenuSubItem key={child.key}>
                    <SidebarMenuSubButton
                      asChild
                      isActive={isChildActive(child.url, item.children!)}
                    >
                      <Link href={child.url} onClick={handleClick}>
                        <child.icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{child.title}</span>
                      </Link>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            </CollapsibleContent>
          </SidebarMenuItem>
        </Collapsible>
      );
    }

    const isActive = item.key === "configuracion"
      ? pathname.startsWith("/configuracion")
      : pathname === item.url || pathname.startsWith(item.url + "/");

    return (
      <SidebarMenuItem key={item.key}>
        <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
          <Link href={item.url} onClick={handleClick}>
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{item.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="pb-2">
        <Link href="/dashboard" onClick={handleClick} className="flex items-center gap-3 px-1 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-foreground text-sidebar">
            <Zap className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm font-bold leading-tight tracking-tight">Greeet</span>
              <span className="text-[11px] leading-tight opacity-55 truncate">
                {user?.activeFarm?.name ?? "Granja Porcina"}
              </span>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {groups.main.length > 0 && (
          <SidebarGroup>
            <SidebarGroupContent className="mt-1">
              <SidebarMenu>{groups.main.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groups.produccion.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Producción</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{groups.produccion.map(renderItem)}</SidebarMenu>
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

        {groups.comercial.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Comercial</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{groups.comercial.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groups.config.length > 0 && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>{groups.config.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

      </SidebarContent>

      <SidebarFooter className="pb-3">
        <SidebarMenu>
          {/* <SidebarMenuItem>
            <SidebarMenuButton tooltip="Soporte">
              <HelpCircle className="h-4 w-4" />
              <span>Soporte</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Feedback">
              <Send className="h-4 w-4" />
              <span>Feedback</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarSeparator className="my-1" /> */}

          <SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip={displayName || "Usuario"} className="cursor-pointer h-auto py-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-foreground text-sidebar text-xs font-bold">
                {initials || "?"}
              </div>
              <div className="flex flex-col flex-1 min-w-0">
                <span className="font-semibold text-sm leading-tight truncate">
                  {displayName || "Usuario"}
                </span>
                <span className="text-[11px] leading-tight opacity-55 truncate">
                  {user?.email ?? ""}
                </span>
              </div>
              <span className="group-data-[collapsible=icon]:hidden">
                <ChevronsUpDown className="h-4 w-4 opacity-40" />
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Cerrar Sesión" onClick={logout}>
              <LogOut className="h-4 w-4" />
              <span>Cerrar Sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
