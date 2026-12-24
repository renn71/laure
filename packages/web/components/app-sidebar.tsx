"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  BookOpen,
  Archive,
  Users,
  Heart,
  ChevronRight,
  Monitor,
  Package,
  ShoppingCart,
  Truck,
  Scale,
  Wallet,
  BarChart3,
  HelpCircle,
  Settings,
  Banknote,
  BookOpenCheck,
  Landmark,
  Receipt,
  Factory,
  ListTodo,
  ShieldCheck,
  PiggyBank,
  FileSpreadsheet,
  CalendarClock,
  Stethoscope,
  Boxes,
  Wheat,
  History,
  Warehouse,
  ArrowLeftRight,
  ClipboardCheck,
} from "lucide-react";
import { Inbox, type LucideIcon } from "lucide-react";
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { SidebarUserMenu } from "@/components/sidebar-user-menu";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/features/access/hooks/use-access";
import { featureForPath, permissionsForPath } from "@/lib/route-access";
import { visibleSettingsTabs } from "@/lib/settings-tabs";
import { cn } from "@/lib/utils";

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
  // ── General: lo del día a día ──────────────────────────────────────────────
  { title: "Panel", url: "/dashboard", icon: LayoutDashboard, key: "dashboard", group: "general" },
  { title: "Monitor", url: "/monitor", icon: Monitor, key: "monitor", group: "general" },
  { title: "Tareas", url: "/tareas", icon: ListTodo, key: "tasks", group: "general" },
  { title: "Reportes", url: "/reportes", icon: BarChart3, key: "reports", group: "general" },
  { title: "SENASAG", url: "/reportes/senasag", icon: FileSpreadsheet, key: "senasag", group: "general" },

  // ── Producción: animales y lotes ───────────────────────────────────────────
  {
    title: "Reproductores",
    url: "/animales",
    icon: Heart,
    key: "animals",
    group: "produccion",
    children: [
      { title: "Madres", url: "/animales", icon: Heart, key: "animals-mothers" },
      { title: "Verracos", url: "/animales/verracos", icon: Heart, key: "boars" },
      { title: "Grupos de servicio", url: "/animales/grupos", icon: CalendarClock, key: "service-groups" },
    ],
  },
  { title: "Lotes", url: "/lotes", icon: Package, key: "batches", group: "produccion" },
  { title: "Observaciones", url: "/observaciones", icon: ClipboardList, key: "observations", group: "produccion" },

  // ── Sanidad ─────────────────────────────────────────────────────────────────
  { title: "Medicamentos", url: "/medicina", icon: BookOpen, key: "medicine-main", group: "sanidad" },
  { title: "Tratamientos", url: "/medicina/historial", icon: History, key: "treatment-history", group: "sanidad" },
  { title: "Calendario sanitario", url: "/medicina/calendario", icon: CalendarClock, key: "health-calendar", group: "sanidad" },
  { title: "Guía de diagnóstico", url: "/medicina/diagnostico", icon: Stethoscope, key: "diagnostic-guide", group: "sanidad" },

  { title: "Bioseguridad", url: "/bioseguridad", icon: ShieldCheck, key: "biosecurity", group: "sanidad" },

  // ── Almacén: insumos ────────────────────────────────────────────────────────
  { title: "Existencias", url: "/almacen/existencias", icon: Boxes, key: "warehouse-stock", group: "almacen" },
  { title: "Alimento", url: "/almacen", icon: Wheat, key: "warehouse-food", group: "almacen" },
  {
    title: "Operaciones",
    url: "/almacen/movimientos",
    icon: Archive,
    key: "warehouse",
    group: "almacen",
    children: [
      { title: "Movimientos", url: "/almacen/movimientos", icon: History, key: "warehouse-movements" },
      { title: "Transferencias", url: "/almacen/transferencias", icon: ArrowLeftRight, key: "warehouse-transfers" },
      { title: "Conteos", url: "/almacen/conteos", icon: ClipboardCheck, key: "warehouse-counts" },
      { title: "Almacenes", url: "/almacen/almacenes", icon: Warehouse, key: "warehouses" },
    ],
  },

  // ── Comercial: lo que entra (ventas) y lo que se compra ─────────────────────
  {
    title: "Ventas",
    url: "/ventas/pedidos",
    icon: ShoppingCart,
    key: "sales",
    group: "comercial",
    children: [
      { title: "Venta simple", url: "/ventas/simple", icon: Banknote, key: "quick-sale" },
      { title: "Pedidos", url: "/ventas/pedidos", icon: ShoppingCart, key: "sales-orders" },
      { title: "Despachos", url: "/ventas/despachos", icon: Truck, key: "dispatch" },
      { title: "Liquidaciones", url: "/ventas/liquidaciones", icon: Scale, key: "settlements" },
      { title: "Cobros", url: "/ventas/cobros", icon: Wallet, key: "receivables" },
      { title: "Clientes", url: "/clientes", icon: Users, key: "customers" },
    ],
  },
  {
    title: "Compras",
    url: "/finanzas/compras",
    icon: Receipt,
    key: "purchasing",
    group: "comercial",
    children: [
      { title: "Compras", url: "/finanzas/compras", icon: Receipt, key: "purchases" },
      { title: "Por pagar", url: "/finanzas/por-pagar", icon: Wallet, key: "payables" },
      { title: "Proveedores", url: "/finanzas/proveedores", icon: Factory, key: "suppliers" },
    ],
  },

  // ── Finanzas: el dinero ─────────────────────────────────────────────────────
  { title: "Resumen financiero", url: "/finanzas", icon: PiggyBank, key: "finance-overview", group: "finanzas" },
  { title: "Caja y bancos", url: "/finanzas/caja", icon: Landmark, key: "cash", group: "finanzas" },
  { title: "Gastos", url: "/finanzas/gastos", icon: FileSpreadsheet, key: "expenses", group: "finanzas" },
  { title: "Cuentas por cobrar", url: "/finanzas/cobranzas", icon: Banknote, key: "aging", group: "finanzas" },
  { title: "Contabilidad", url: "/finanzas/contabilidad", icon: BookOpenCheck, key: "accounting", group: "finanzas" },

  { title: "Ayuda", url: "/ayuda", icon: HelpCircle, key: "help", group: "config" },
  { title: "Configuración", url: "/configuracion", icon: Settings, key: "configuracion", group: "config" },
  {
    title: "Plataforma",
    url: "/plataforma",
    icon: ShieldCheck,
    key: "platform",
    group: "platform",
    children: [
      { title: "Granjas y planes", url: "/plataforma", icon: ShieldCheck, key: "platform-overview" },
      { title: "Solicitudes de demo", url: "/plataforma/solicitudes", icon: Inbox, key: "demo-requests" },
    ],
  },
];

/** Orden y título de los grupos del menú. */
const GROUPS: { id: string; label?: string }[] = [
  { id: "general" },
  { id: "produccion", label: "Producción" },
  { id: "sanidad", label: "Sanidad" },
  { id: "almacen", label: "Almacén" },
  { id: "comercial", label: "Comercial" },
  { id: "finanzas", label: "Finanzas" },
  { id: "config" },
  { id: "platform", label: "Plataforma" },
];

/**
 * Menú según los permisos del usuario (ver lib/route-access.ts). El superadmin no opera granjas
 * (la API lo rechaza en esas rutas): solo ve Plataforma.
 */
function getNavForAccess(
  isPlatformAdmin: boolean,
  canAny: (perms: string[]) => boolean,
  isOn: (feature: string) => boolean,
): NavItem[] {
  if (isPlatformAdmin) return allNav.filter((item) => item.group === "platform");
  const visible = (url: string) => {
    const need = permissionsForPath(url);
    const feature = featureForPath(url);
    return (need === null || canAny(need)) && (feature === null || isOn(feature));
  };
  return allNav
    .filter((item) => item.group !== "platform")
    .map((item) => {
      if (!item.children) return item;
      return { ...item, children: item.children.filter((c) => visible(c.url)) };
    })
    // Configuración solo aparece si el usuario puede abrir alguna de sus pestañas.
    .filter((item) => (item.key === "configuracion" ? visibleSettingsTabs(canAny).length > 0 : true))
    .filter((item) => (item.children ? item.children.length > 0 : visible(item.url)));
}

export function AppSidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { isMobile, setOpenMobile, state: sidebarState } = useSidebar();

  const { canAny, isOn } = useAccess();
  const isPlatformAdmin = user?.platformLevel === "superadmin";
  const isCollapsed = sidebarState === "collapsed";

  const nav = getNavForAccess(isPlatformAdmin, canAny, isOn);

  const groups = GROUPS.map((g) => ({ ...g, items: nav.filter((i) => i.group === g.id) })).filter((g) => g.items.length > 0);

  // La sección abierta siempre queda a la vista, aunque el menú no entre completo.
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    content.current?.querySelector('[data-active="true"]:not([aria-expanded])')?.scrollIntoView({ block: "nearest" });
  }, [pathname, nav.length]);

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
              <SidebarMenuButton className="h-8 gap-2.5 px-2.5 text-[13px]" isActive={childActive} tooltip={item.title}>
                <item.icon strokeWidth={1.75} />
                <span className="flex-1">{item.title}</span>
                <span className="group-data-[collapsible=icon]:hidden">
                  <ChevronRight className="h-3.5 w-3.5 opacity-40 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                </span>
              </SidebarMenuButton>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <SidebarMenuSub className="mx-4.5 my-0.5 gap-0.5 pr-0">
                {item.children.map((child) => (
                  <SidebarMenuSubItem key={child.key}>
                    <SidebarMenuSubButton className="h-7 text-[13px]"
                      asChild
                      isActive={isChildActive(child.url, item.children!)}
                    >
                      <Link href={child.url} onClick={handleClick}>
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
      : pathname === item.url ||
        (pathname.startsWith(item.url + "/") && !allNav.some((n) => n.url !== item.url && n.url.startsWith(item.url + "/") && pathname.startsWith(n.url)));

    return (
      <SidebarMenuItem key={item.key}>
        <SidebarMenuButton className="h-8 gap-2.5 px-2.5 text-[13px]" asChild isActive={isActive} tooltip={item.title}>
          <Link href={item.url} onClick={handleClick}>
            <item.icon strokeWidth={1.75} />
            <span className="flex-1">{item.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="px-2 pb-3 pt-2">
        <Link
          href={isPlatformAdmin ? "/plataforma" : "/dashboard"}
          onClick={handleClick}
          aria-label="Desa, ir al inicio"
          className={cn("flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring", isCollapsed ? "justify-center py-1" : "px-2 py-1.5")}
        >
          <LogoMark size={isCollapsed ? 28 : 38} />
          {!isCollapsed && (
            <span className="flex min-w-0 flex-col gap-1">
              <Wordmark size={23} />
              <span className="truncate text-xs leading-tight">{isPlatformAdmin ? "Plataforma" : user?.activeFarm?.name ?? "Sin granja activa"}</span>
            </span>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent ref={content} className="gap-0 [scrollbar-width:thin]">
        {groups.map((g, i) => (
          <SidebarGroup key={g.id} className={cn("px-2 py-0", i > 0 && "pt-4", g.id === "config" && "mt-auto pb-2")}>
            {g.label && <SidebarGroupLabel className="mb-0.5 h-6 px-2.5 text-xs font-medium text-sidebar-foreground/80">{g.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">{g.items.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t px-2 pb-2 pt-2">
        <SidebarMenu>
          <SidebarUserMenu />
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
