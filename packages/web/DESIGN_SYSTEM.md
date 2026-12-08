# Sistema de diseño (web)

Referencia: la vista `/animales`. Minimalista: bordes finos, texto 13px, tonos apagados, sin sombras.

## Dónde cambiar qué

| Quiero cambiar…                         | Edito…                                           |
| --------------------------------------- | ------------------------------------------------ |
| Colores de estado (verde/ámbar/rojo…)   | `app/globals.css` → variables `--*-soft`         |
| Colores base, radios, bordes            | `app/globals.css` → `:root` / `.dark`            |
| Tamaños/espaciado de encabezado         | `components/ds/page-header.tsx`                  |
| Barra de búsqueda/filtros/vista         | `components/ds/toolbar.tsx`                      |
| Cajas de datos, KPIs, paneles           | `components/ds/surface.tsx`                      |
| Menú de acciones por fila               | `components/ds/row-menu.tsx`                     |
| Diálogo de confirmación                 | `components/ds/confirm-dialog.tsx`               |
| Panel de filtros                        | `components/ds/filter-drawer.tsx`                |
| Avisos (warning/error/info)             | `components/ds/callout.tsx`                      |

## Componentes (`@/components/ds`)

- `Page`, `PageHeader`, `SectionHeading` — estructura de página.
- `Toolbar`, `SearchField`, `FilterButton`, `ClearFiltersButton`, `ViewToggle` — barra sobre listados.
- `DataSurface`, `MobileList`, `Panel`, `StatTile`, `StatGrid`, `KeyValue` — contenedores.
- `StatusBadge tone="success|warning|danger|info|accent|neutral"` — etiquetas de estado.
- `Callout tone=…` — avisos en línea.
- `RowMenu items=[…]` — menú ⋯ (soporta `hidden`, `destructive`, separadores).
- `ConfirmDialog`, `FilterDrawer`, `FilterGroup`.
- `FormField`, `FormGrid` — campos de formulario y modales (etiqueta + control + ayuda/error).

## Reglas

1. Nunca usar colores Tailwind crudos (`bg-green-100`, `text-amber-600`…). Usar tonos: `bg-success-soft text-success-soft-foreground`, o `StatusBadge`/`Callout`.
2. Página = `<Page>` + `<PageHeader>` (+ `<Toolbar>` si es listado). Un solo `h1` por página.
3. Tablas dentro de `DataSurface`; versión móvil con `MobileList`.
4. Iconos en botones: `size-3.5` (el botón ya trae `gap-1.5`; no usar `mr-*`).
5. Cifras KPI: `text-lg font-semibold tabular-nums` (`StatTile`).
6. Modales: `Dialog` con `DialogHeader` (título + descripción), cuerpo `space-y-4 py-2` con `FormField`/`FormGrid`, `DialogFooter` con Cancelar (outline) + acción. Confirmaciones con `ConfirmDialog`. Controles: siempre `Input`/`Textarea`/`Select` de `components/ui`, nunca `<input>` con clases propias.
7. `Card`, `Badge` y `ContentPanel` ya usan estos valores por defecto.

## Ejemplo mínimo

```tsx
<Page>
  <PageHeader title="Proveedores" description="Quién provee alimento." actions={<Button>Nuevo</Button>} />
  <Toolbar>
    <SearchField value={q} onChange={setQ} />
    <FilterButton count={n} onClick={open} />
  </Toolbar>
  <DataSurface><Table>…</Table></DataSurface>
</Page>
```
