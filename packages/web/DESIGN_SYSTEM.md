# Sistema de diseño (web)

Referencia: la vista `/animales`. Letras: Space Grotesk en títulos (`h1`–`h4`, automático) y cifras grandes (`font-brand`); Montserrat en el resto. Minimalista: bordes finos, texto 13px, tonos apagados, sin sombras.

## Color principal

- `primary` (`#A8CFF5`) es solo fondo: botones, selección, avatar. Encima va `primary-foreground` (tinta `#0A1F3D`), nunca blanco.
- `primary-strong` (`#2A6BB0`) es para texto, íconos, bordes activos, barras y foco. `text-primary` no se lee sobre blanco.
- `primary-hover` para el botón al pasar el mouse; `bg-primary/20` para una fila o tarjeta elegida.

## Dónde cambiar qué

| Quiero cambiar…                         | Edito…                                           |
| --------------------------------------- | ------------------------------------------------ |
| Colores de estado (verde/ámbar/rojo…)   | `app/globals.css` → variables `--*-soft`         |
| Colores base, radios, bordes            | `app/globals.css` → `:root` / `.dark`            |
| Tamaños/espaciado de encabezado         | `components/ds/page-header.tsx`                  |
| Barra de búsqueda/vista                 | `components/ds/toolbar.tsx`                      |
| Cajas de datos, KPIs, paneles           | `components/ds/surface.tsx`                      |
| Menú de acciones por fila               | `components/ds/row-menu.tsx`                     |
| Diálogo de confirmación                 | `components/ds/confirm-dialog.tsx`               |
| Filtros de listados y reportes          | `components/ds/filters.tsx`                      |
| Avisos (warning/error/info)             | `components/ds/callout.tsx`                      |

## Componentes (`@/components/ds`)

- `Page`, `PageHeader`, `SectionHeading` — estructura de página.
- `Toolbar`, `SearchField`, `ClearFiltersButton`, `ViewToggle` — barra sobre listados.
- `FilterBar` con `FilterSelect`, `FilterMultiSelect`, `DateRangeFilter` — filtros "Nombre: valor" (`FilterTrigger`); en celular van en una hoja.
- `DataSurface`, `MobileList`, `Panel`, `StatTile`, `StatGrid`, `KeyValue` — contenedores.
- `StatusBadge tone="success|warning|danger|info|accent|neutral"` — etiquetas de estado.
- `Callout tone=…` — avisos en línea.
- `RowMenu items=[…]` — menú ⋯ (soporta `hidden`, `destructive`, separadores).
- `ConfirmDialog`.
- `FormField`, `FormGrid` — campos de formulario y modales (etiqueta + control + ayuda/error).

## Reglas

1. Nunca usar colores Tailwind crudos (`bg-green-100`, `text-amber-600`…). Usar tonos: `bg-success-soft text-success-soft-foreground`, o `StatusBadge`/`Callout`.
2. Página = `<Page>` + `<PageHeader>` (+ `<Toolbar>` si es listado). Un solo `h1` por página.
3. Tablas dentro de `DataSurface`; versión móvil con `MobileList`.
4. Iconos en botones: `size-3.5` (el botón ya trae `gap-1.5`; no usar `mr-*`).
5. Cifras KPI: `text-lg font-semibold tabular-nums` (`StatTile`).
6. Modales: `Dialog` con `DialogHeader` (título + descripción), cuerpo `space-y-4 py-2` con `FormField`/`FormGrid`, `DialogFooter` con Cancelar (outline) + acción. Confirmaciones con `ConfirmDialog`. Controles: siempre `Input`/`Textarea`/`Select` de `components/ui`, nunca `<input>` con clases propias.
7. Filtros: nombre corto en singular, "Todos"/"Todas" para no filtrar (valor `""`, nunca un valor inventado) y opciones que no repitan el nombre.
8. `Card`, `Badge` y `ContentPanel` ya usan estos valores por defecto.

## Ejemplo mínimo

```tsx
<Page>
  <PageHeader title="Proveedores" description="Quién provee alimento." actions={<Button>Nuevo</Button>} />
  <Toolbar>
    <SearchField value={q} onChange={setQ} />
    <FilterBar count={rubro ? 1 : 0} canClear={!!(q || rubro)} onClear={limpiar}>
      <FilterSelect label="Rubro" allLabel="Todos" value={rubro} onChange={setRubro} options={rubros} />
    </FilterBar>
  </Toolbar>
  <DataSurface><Table>…</Table></DataSurface>
</Page>
```
