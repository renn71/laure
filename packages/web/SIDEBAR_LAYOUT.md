# Sidebar Layout — Guía de implementación

Implementación del layout tipo SaaS con sidebar como capa de fondo y panel de contenido flotante, basado en el diseño de [Piper CRM](https://shadcn-crm-dashboard.vercel.app).

---

## Resultado visual

```
┌─────────────────────────────────────────────┐
│ [indigo]  ┌─────────────────────────────┐   │
│  ⚡ App   │  Header          [toggle]   │   │
│           │─────────────────────────────│   │
│  Dashboard│                             │   │
│  Monitor  │   Contenido de la página    │   │
│           │   (panel blanco flotante)   │   │
│ Producción│                             │   │
│  Ganado ▾ │                             │   │
│   Madres  │                             │   │
│   Verracos│                             │   │
│  Lotes    │                             │   │
│           └─────────────────────────────┘   │
│  👤 Usuario                                 │
└─────────────────────────────────────────────┘
```

El sidebar **es** el fondo de la página. El panel blanco flota encima con esquinas redondeadas.

---

## Stack requerido

- Next.js (App Router)
- shadcn/ui
- Tailwind CSS v4
- `@radix-ui/react-collapsible`

```bash
pnpm add @radix-ui/react-collapsible
```

---

## Archivos a crear / modificar

```
components/
  ui/
    collapsible.tsx       ← nuevo
  app-sidebar.tsx         ← modificar
app/
  (dashboard)/
    layout.tsx            ← modificar
  globals.css             ← modificar
```

---

## 1. `components/ui/collapsible.tsx`

```tsx
'use client';

import * as CollapsiblePrimitive from '@radix-ui/react-collapsible';

const Collapsible = CollapsiblePrimitive.Root;
const CollapsibleTrigger = CollapsiblePrimitive.CollapsibleTrigger;
const CollapsibleContent = CollapsiblePrimitive.CollapsibleContent;

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
```

---

## 2. `app/(dashboard)/layout.tsx`

La clave es usar `SidebarInset` en vez de un `div` genérico como contenedor del contenido.

```tsx
import type { PropsWithChildren } from "react";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export default function DashboardLayout({ children }: PropsWithChildren) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center border-b px-4 gap-2">
          <SidebarTrigger />
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 overflow-x-auto p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
```

> `SidebarInset` renderiza con `m-2 ml-0 rounded-xl shadow-sm bg-background` cuando el sidebar usa `variant="inset"` — esto crea el efecto flotante automáticamente.

---

## 3. `components/app-sidebar.tsx`

### 3.1 Estructura de datos

```tsx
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
  group?: string;        // agrupa en secciones con label
  children?: SubNavItem[]; // activa el comportamiento collapsible
};
```

### 3.2 Componente raíz

```tsx
// variant="inset" activa el canvas indigo en todo el fondo de página
// collapsible="icon" permite colapsar el sidebar a solo iconos
<Sidebar collapsible="icon" variant="inset">
```

### 3.3 Header con logo

```tsx
<SidebarHeader className="pb-2">
  <Link href="/dashboard" className="flex items-center gap-3 px-1 py-3">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-foreground text-sidebar">
      <Zap className="h-5 w-5" />
    </div>
    {!isCollapsed && (
      <div className="flex flex-col overflow-hidden">
        <span className="text-sm font-bold leading-tight tracking-tight">
          NombreApp
        </span>
        <span className="text-[11px] leading-tight opacity-55 truncate">
          Subtítulo o nombre de cuenta
        </span>
      </div>
    )}
  </Link>
</SidebarHeader>
```

### 3.4 Items sin hijos — navegación directa

Sin flecha, sin expansión. Solo navega.

```tsx
<SidebarMenuItem key={item.key}>
  <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
    <Link href={item.url}>
      <item.icon className="h-4 w-4 shrink-0" />
      <span className="flex-1">{item.title}</span>
      {/* badge opcional */}
      {hasAlert && (
        <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
          {count}
        </span>
      )}
    </Link>
  </SidebarMenuButton>
</SidebarMenuItem>
```

### 3.5 Items con hijos — collapsible

> **Fix crítico:** el `ChevronRight` va dentro de un `<span>` con `group-data-[collapsible=icon]:hidden`.
> Si va como SVG directo, el sidebar aplica `[&>svg]:size-4` a todos los SVGs y en modo
> collapsed aparecen dos iconos en un botón de 32px.

```tsx
<Collapsible
  key={item.key}
  asChild
  defaultOpen={childActive}   // abre por defecto si algún hijo está activo
  className="group/collapsible"
>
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
              isActive={pathname === child.url || pathname.startsWith(child.url + "/")}
            >
              <Link href={child.url}>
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
```

### 3.6 Footer con perfil de usuario

```tsx
<SidebarFooter className="pb-3">
  <SidebarMenu>
    <SidebarSeparator className="my-1" />

    <SidebarMenuItem>
      <SidebarMenuButton size="lg" className="h-auto py-2">
        {/* Avatar con iniciales */}
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-foreground text-sidebar text-xs font-bold">
          {initials}
        </div>
        {/* Nombre y email */}
        <div className="flex flex-col flex-1 min-w-0">
          <span className="font-semibold text-sm leading-tight truncate">
            {displayName}
          </span>
          <span className="text-[11px] leading-tight opacity-55 truncate">
            {email}
          </span>
        </div>
        {/* ChevronsUpDown también en span para ocultar en collapsed */}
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
```

---

## 4. `globals.css`

### 4.1 Variables de color — tema Índigo

```css
:root {
  /* Primario — botones, focus rings */
  --primary: oklch(0.48 0.22 270);
  --primary-foreground: oklch(0.98 0 0);
  --ring: oklch(0.55 0.20 270);

  /* Sidebar — indigo oscuro */
  --sidebar: oklch(0.30 0.18 270);
  --sidebar-foreground: oklch(0.93 0.03 270);
  --sidebar-primary: oklch(0.72 0.18 270);
  --sidebar-primary-foreground: oklch(0.20 0.10 270);
  --sidebar-accent: oklch(0.38 0.18 270);
  --sidebar-accent-foreground: oklch(0.95 0.03 270);
  --sidebar-border: oklch(0.42 0.16 270);
  --sidebar-ring: oklch(0.72 0.18 270);
}
```

> Para cambiar el color del sidebar solo modificá el hue (`270` = índigo).
> Referencia: `195` = teal, `145` = verde, `45` = naranja, `0` = rojo.

### 4.2 Estilos base del sidebar

```css
@layer base {
  /* Cursor pointer en todos los botones del sidebar */
  [data-sidebar="menu-button"],
  [data-sidebar="menu-sub-button"] {
    cursor: pointer;
  }

  /* Labels de sección en uppercase estilo SaaS */
  [data-slot="sidebar-group-label"] {
    text-transform: uppercase;
    letter-spacing: 0.07em;
    font-size: 0.65rem;
    opacity: 0.55;
  }

  /* Item activo en negrita */
  [data-sidebar="menu-button"][data-active="true"] {
    font-weight: 700;
  }

  /* Scrollbar fino y discreto */
  [data-slot="sidebar-content"] {
    scrollbar-width: thin;
    scrollbar-color: oklch(0.46 0.16 270) transparent;
  }
  [data-slot="sidebar-content"]::-webkit-scrollbar {
    width: 3px;
  }
  [data-slot="sidebar-content"]::-webkit-scrollbar-track {
    background: transparent;
  }
  [data-slot="sidebar-content"]::-webkit-scrollbar-thumb {
    background: oklch(0.46 0.16 270);
    border-radius: 2px;
  }
}
```

---

## Cómo funciona el efecto layered

| Elemento | Clase / Prop | Efecto |
|---|---|---|
| `<Sidebar variant="inset">` | `has-data-[variant=inset]:bg-sidebar` en el wrapper | Toda la página toma el color `--sidebar` |
| `<SidebarInset>` | `m-2 ml-0 rounded-xl shadow-sm` | El panel de contenido flota sobre el fondo |
| `--sidebar` oscuro | Color CSS variable | Crea el contraste con el panel blanco |

---

## Colores alternativos

| Nombre | Variable `--sidebar` | Hue scrollbar |
|---|---|---|
| Índigo (actual) | `oklch(0.30 0.18 270)` | `oklch(0.46 0.16 270)` |
| Teal / Petróleo | `oklch(0.32 0.10 195)` | `oklch(0.48 0.09 195)` |
| Slate oscuro | `oklch(0.20 0.01 250)` | `oklch(0.35 0.01 250)` |
| Verde bosque | `oklch(0.22 0.05 145)` | `oklch(0.38 0.05 145)` |
| Naranja quemado | `oklch(0.35 0.12 45)` | `oklch(0.50 0.10 45)` |

---

## Errores comunes

**SVG directo en SidebarMenuButton rompe el collapsed mode**
```tsx
// ❌ MAL — aparecen 2 iconos en modo collapsed
<SidebarMenuButton>
  <Icon />
  <span>Label</span>
  <ChevronRight />   ← SVG directo, visible en collapsed
</SidebarMenuButton>

// ✅ BIEN — el chevron se oculta en collapsed
<SidebarMenuButton>
  <Icon />
  <span>Label</span>
  <span className="group-data-[collapsible=icon]:hidden">
    <ChevronRight />
  </span>
</SidebarMenuButton>
```

**Items sin hijos no deben tener flecha**
Solo los items con `children` usan `Collapsible` y muestran `ChevronRight`. Los items de navegación directa no llevan ningún indicador.

**Active state del item padre con hijos**
```tsx
// Marcar como activo si algún hijo coincide con la ruta actual
const childActive = item.children.some(
  (c) => pathname === c.url || pathname.startsWith(c.url + "/")
);
```
