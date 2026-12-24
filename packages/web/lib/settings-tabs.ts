import {
  Building2, CalendarClock, Grid2x2, Layers, Map, Package, ShieldCheck, ToggleRight, UsersRound, Warehouse,
  type LucideIcon,
} from "lucide-react";
import { permissionsForPath } from "@/lib/route-access";

export type SettingsTab = { label: string; description: string; href: string; icon: LucideIcon };
export type SettingsGroup = { label: string; items: SettingsTab[] };

/**
 * Secciones de Configuración, en el orden del menú lateral. Para agregar una: sumar la línea acá,
 * crear su página en `app/(dashboard)/configuracion/` y su permiso en `route-access.ts`.
 */
export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    label: "General",
    items: [
      { label: "Granja", description: "Datos de la granja, parámetros de producción y metas.", href: "/configuracion/granja", icon: Building2 },
      { label: "Funciones", description: "Qué partes del sistema usa tu granja.", href: "/configuracion/funciones", icon: ToggleRight },
    ],
  },
  {
    label: "Equipo",
    items: [
      { label: "Personal", description: "Quién entra al sistema.", href: "/configuracion/usuarios", icon: UsersRound },
      { label: "Puestos", description: "Qué puede ver y hacer cada puesto.", href: "/configuracion/roles", icon: ShieldCheck },
    ],
  },
  {
    label: "Operación",
    items: [
      { label: "Registros", description: "Hasta cuándo se pueden cargar datos con fecha pasada.", href: "/configuracion/registros", icon: CalendarClock },
      { label: "Inventario", description: "Cómo se descuentan y controlan las existencias.", href: "/configuracion/inventario", icon: Package },
    ],
  },
  {
    label: "Infraestructura",
    items: [
      { label: "Plano", description: "La ubicación de cada galpón en el terreno.", href: "/configuracion/infraestructura/plano", icon: Map },
      { label: "Ambientes", description: "Maternidad, recría, engorde y demás áreas.", href: "/configuracion/infraestructura/ambientes", icon: Layers },
      { label: "Galpones", description: "Los galpones de cada ambiente.", href: "/configuracion/infraestructura/galpones", icon: Warehouse },
      { label: "Jaulas", description: "Las jaulas de cada galpón y su estado.", href: "/configuracion/infraestructura/jaulas", icon: Grid2x2 },
    ],
  },
  // Mi plan: oculto por ahora. Para volver a mostrarlo, descomentar acá, en configuracion/plan/page.tsx,
  // en subscription-banner.tsx y en features/help/content.ts.
  // {
  //   label: "Suscripción",
  //   items: [{ label: "Mi plan", description: "Tu suscripción y cómo pagarla.", href: "/configuracion/plan", icon: CreditCard }],
  // },
];

/** Grupos con las secciones que el usuario puede abrir según sus permisos. */
export function visibleSettingsGroups(canAny: (perms: string[]) => boolean): SettingsGroup[] {
  return SETTINGS_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((t) => {
      const need = permissionsForPath(t.href);
      return need === null || canAny(need);
    }),
  })).filter((g) => g.items.length > 0);
}

export function visibleSettingsTabs(canAny: (perms: string[]) => boolean): SettingsTab[] {
  return visibleSettingsGroups(canAny).flatMap((g) => g.items);
}
