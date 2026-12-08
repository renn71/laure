# Greeet — progreso de implementación

> **Actualizar este archivo cada vez que se complete un entregable o se posponga trabajo.** Mantener orden por fases (`PLAN_IMPLEMENTACION_POR_FASES.md`) sin huecos.

**Última actualización**: 2026-10-18 (revisión flujo madre → venta, correcciones, comparativo, genética, calendario sanitario y modo sin conexión)

---

## Leyenda

| Estado | Significado |
|--------|-------------|
| Pendiente | No iniciado |
| En curso | Alguien está trabajando activamente |
| Hecho | Criterios de verificación cumplidos |
| Bloqueado | Depende de X; anotar en notas |

---

## Fase 0 — Setup + identidad (solo en `packages/api`) + cliente web/app

### Regla de arquitectura (auth)

| Tema | Responsable |
|------|-------------|
| Contraseñas, hash, JWT o cookie httpOnly de sesión | **`packages/api`** |
| `FarmMembership`, `FarmRole`, `active_farm_id` (Prisma: `activeFarmId`) | **`packages/api`** + Prisma |
| SuperAdmin: alta de **farms**, **primer admin**, sin registro público | **`packages/api`** rutas **`/admin/*`** |
| Superficie **pública** en la web | Solo **`/login`** (y assets). **Sin** alta abierta de usuario ni granja |
| Next.js | Cliente: TanStack Query → API; `middleware` solo redirige si no hay sesión (UX) |
| Expo | Mismo contrato: login y selector de granja contra la API |

### Resumen: qué incluye la Fase 0

1. Monorepo operativo + Docker **Postgres + Redis**.  
2. **Prisma**: modelos IAM en inglés (`User`, `Farm`, `FarmMembership`, enum `FarmRole`; columnas BD `snake_case` — PRD §8).  
3. **`packages/api`**: `GET /health`; **`POST /auth/login`**, **`POST /auth/logout`**, **`GET/PATCH /auth/me`**, **`PATCH /auth/me/active-farm`**; rutas **`/admin/*`** para SuperAdmin; **CRUD** miembros **`/farms/:farmId/users`**; middleware JWT (`platformLevel`, `activeFarmId`) en rutas protegidas.  
4. **`packages/web`**: env con URL de API; **`middleware`** (público = login); pantalla **`/login`**; página **`/users`** (`features/users/` + shadcn + Query + Table + modales/drawer).  
5. **`packages/app`**: login + **elegir granja** si hay varias membresías.  

### Checklist técnica Fase 0

| Item | Estado | Notas / rutas |
|------|--------|----------------|
| Monorepo pnpm (`web`, `api`, `app`) | Hecho | `pnpm-workspace.yaml`, `packages/*` |
| Docker Postgres + Redis | Hecho | `docker-compose.yml` raíz (`pnpm docker:up`). **Ejecución** local requiere Docker Desktop / engine en la máquina del desarrollador |
| Prisma schema IAM + migración | Hecho | `packages/database`; migración `20260526180000_init_english_schema`. **Dev:** si la BD tiene el esquema anterior en español, `pnpm --filter @greeet/database exec prisma migrate reset` (datos locales) antes de seed |
| API `GET /health` | Hecho | `packages/api` |
| API `POST /auth/login`, sesión JWT | Hecho | Bearer + cookie duplicado en web (`greeet_access_token`) |
| API `GET/PATCH /auth/me`, farm activo | Hecho | `PATCH /auth/me/active-farm` refresca JWT |
| API `/admin/*` (SuperAdmin) | Hecho | `POST/GET /admin/farms` + **`/admin/farms/:farmId/users`** (mismo JSON que tenant) |
| API CRUD `/farms/:farmId/users` | Hecho | Farm admin + JWT farm activo; SuperAdmin no usa esta ruta tenant |
| Web `.env` `NEXT_PUBLIC_API_URL` (+ CORS) | Hecho | `packages/web/.env.example`; API: `WEB_ORIGIN` + `CORS_EXTRA_ORIGINS` (`packages/api/.env.example`); **`createApp`** permite `Origin` ausente (app nativa), `exp://` y localhost |
| Web middleware (cookie / redirecciones) | Hecho | `packages/web/middleware.ts` (`/dashboard`, `/users`, `/`; redirect `/usuarios` → `/users`) |
| Web `/login` + feature auth | Hecho | [shadcn](https://ui.shadcn.com/docs/components) |
| Web `/users` | Hecho | `features/users/` (`components/`, `lib/`, `index.ts`) — TanStack Table; drawer; dialog alta |
| Estructura frontend | Hecho | `common/` + `features/<domain>/` en **web** y **app** — ver `.cursor/rules/greeet-frontend-structure.mdc` |
| App login + selector farm | Hecho | `packages/app`: `features/auth/` (token SecureStore/AsyncStorage), `login.tsx`, `select-farm.tsx`, tabs en `(main)/`; `EXPO_PUBLIC_API_URL` en `packages/app/.env.example` |

### Estado Fase 0

**Hecho** — entregables en código + migración/seed en inglés; verificación local confirmada (Docker/Postgres, `db:migrate`, `db:seed`, login web/app).

**Roles en BD (referencia rápida)**  
| Concepto | Dónde en Postgres | Valor típico |
|----------|-------------------|--------------|
| SuperAdmin plataforma | `users.platform_level` | `superadmin` (string, no enum) |
| Admin de una granja | `farm_memberships.role` | `FARM_ADMIN` (enum `FarmRole`) |
| Otros roles de granja | `farm_memberships.role` | `CARETAKER`, `VETERINARIAN`, `SECURITY`, `WAREHOUSE` |

Permisos por pantalla/módulo para esos roles → **Fases 1+** (IAM Fase 0 solo gestión de usuarios + rutas admin/tenant).

### Verificación Fase 0

- [x] `pnpm install`; `pnpm dev:api`; `curl` http://localhost:3001/health  
- [x] `pnpm dev:web`; solo `/login` sin sesión; tras login puede entrar al dashboard  
- [x] `pnpm dev:app`; **`/login` → API** (`EXPO_PUBLIC_API_URL` correcto para emulador/LAN si aplica); si hay varias membresías, pantalla **`/select-farm`** y `PATCH /auth/me/active-farm`  
- [x] `POST …/auth/login` + `GET …/auth/me` devuelve `memberships` y `activeFarm`  
- [x] SuperAdmin puede provisionar farm + admin (sin flujo público)  
- [x] `FARM_ADMIN` crea otro usuario desde `/users` vía API  
- [x] `pnpm --filter @greeet/database studio`: tablas IAM visibles (`users`, `farms`, `farm_memberships`)

### Siguiente paso

**Fase 1 — Infraestructura** (`PLAN_IMPLEMENTACION_POR_FASES.md` § Fase 1): CRUD ambientes, galpones, matriz de jaulas, QR, UI mapa/dashboard.

---

## Fase 1 — Infraestructura (ambientes, galpones, jaulas, QR)

**Estado fase**: Hecho.

### Checklist técnica Fase 1

| Item | Estado | Notas / rutas |
|------|--------|----------------|
| Prisma `Environment` + migración | Hecho | Tabla `environments`; enum `EnvironmentType` (REPRODUCTION, QUARANTINE, MATERNITY, NURSERY, REARING, FINISHING, OTHER) |
| Prisma `Barn` + migración | Hecho | Tabla `barns`; relación con `Environment`; campos `rows`, `cols` |
| Prisma `Pen` + migración | Hecho | Tabla `pens`; `code` único `PEN-{barnId}-R{row}C{col}`; `status` (empty/occupied/maintenance); `@@unique([barnId, row, col])` |
| Migración aplicada | Hecho | `20260525152118_add_infrastructure` |
| API CRUD Ambientes | Hecho | `GET/POST /farms/:farmId/environments`; `GET/PATCH/DELETE /farms/:farmId/environments/:id` |
| API CRUD Galpones + auto-jaulas | Hecho | `POST /farms/:farmId/barns` crea galpón + `rows×cols` pens en una transacción |
| API CRUD Galpones edición/borrado | Hecho | `GET/PATCH/DELETE /farms/:farmId/barns/:id`; PATCH solo name/notes (no rematricula pens) |
| API Pens listado + lookup | Hecho | `GET /farms/:farmId/pens`; `GET /farms/:farmId/pens/:id`; `GET /farms/:farmId/pens/by-code/:code` (para mobile QR scan) |
| API Pens PATCH estado/notas | Hecho | `PATCH /farms/:farmId/pens/:id` — cualquier miembro puede actualizar estado/notas |
| Permisos por rol | Hecho | Reads: `assertFarmTenant`; writes env/barn: `assertFarmAdmin`; PATCH pen: cualquier miembro |
| API compila sin errores TS | Hecho | `pnpm --filter @greeet/api exec tsc --noEmit` → OK |
| Módulo registrado en `app.ts` | Hecho | `infrastructureModule` en prefix `/farms` junto a `farmsModule` |
| Web middleware protege `/infraestructura` | Hecho | `middleware.ts` + `config.matcher` actualizados |
| Web página `/infraestructura` | Hecho | Tabs: **Ambientes** / **Galpones** / **Mapa de jaulas** |
| Web CRUD Ambientes (crear + editar + borrar) | Hecho | Dialog crear/editar con nombre, tipo, notas; botón lápiz por card; confirmación antes de borrar con descripción de cascade |
| Web CRUD Galpones (crear + editar + borrar) | Hecho | Dialog crear con filas/cols/ambiente (auto-indica N jaulas a crear); editar solo nombre/notas; confirmación borrado |
| Mapa visual de jaulas | Hecho | Grid `rows×cols` coloreado por estado; click en celda abre dialog para cambiar estado/notas y muestra código |
| Web compila sin errores TS | Hecho | `pnpm --filter @greeet/web exec tsc --noEmit` → OK |
| `DialogDescription` en todos los dialogs | Hecho | Requisito de accesibilidad Radix — añadido en pen-map + infrastructure-page |

### Modelos Prisma (Fase 1)

| Modelo | Tabla BD | Relaciones |
|--------|----------|------------|
| `Environment` | `environments` | → `Farm` (cascade); ← `Barn[]` |
| `Barn` | `barns` | → `Farm` (cascade), → `Environment` (cascade); ← `Pen[]` |
| `Pen` | `pens` | → `Farm` (cascade), → `Barn` (cascade); único por `(barnId, row, col)` |

### API endpoints (Fase 1)

```
GET    /farms/:farmId/environments
POST   /farms/:farmId/environments          FARM_ADMIN
GET    /farms/:farmId/environments/:id
PATCH  /farms/:farmId/environments/:id      FARM_ADMIN
DELETE /farms/:farmId/environments/:id      FARM_ADMIN

GET    /farms/:farmId/barns[?environmentId]
POST   /farms/:farmId/barns                 FARM_ADMIN  ← crea pens automáticamente
GET    /farms/:farmId/barns/:id             incluye pens[]
PATCH  /farms/:farmId/barns/:id             FARM_ADMIN
DELETE /farms/:farmId/barns/:id             FARM_ADMIN

GET    /farms/:farmId/pens[?barnId]
GET    /farms/:farmId/pens/by-code/:code    para escaneo QR mobile
GET    /farms/:farmId/pens/:id              incluye barn + environment
PATCH  /farms/:farmId/pens/:id              cualquier miembro
```

### Verificación Fase 1

- [x] `pnpm --filter @greeet/database exec prisma migrate dev` aplicada sin errores
- [x] `curl localhost:3001/farms/X/environments` → `{"error":"Unauthorized"}` (protegido)
- [x] `pnpm --filter @greeet/api exec tsc --noEmit` → sin errores
- [x] `pnpm --filter @greeet/web exec tsc --noEmit` → sin errores
- [x] Web middleware redirige `/infraestructura` a `/login` sin sesión
- [x] `GET /health` sigue respondiendo con API corriendo

### Siguiente paso

**Fase 2 — Animales** (`PLAN_IMPLEMENTACION_POR_FASES.md` § Fase 2): CRUD animales, asignación a pens, historial ubicación, trazabilidad.

---

## Fase 2 — Animales

**Estado fase**: Hecho.

### Checklist técnica Fase 2

| Item | Estado | Notas / rutas |
|------|--------|----------------|
| Prisma `Animal` + migración | Hecho | Tabla `animals`; enum `AnimalType` (MOTHER, PIGLET, BOAR); enum `AnimalStatus` (ALIVE, DEAD, SOLD, DISCARDED); `earTag` único por granja (`@@unique([farmId, earTag])`); `penId?` (SetNull al borrar jaula) |
| Prisma `AnimalLocationHistory` + migración | Hecho | Tabla `animal_location_history`; `enteredAt`/`exitedAt?`; → `Animal` (Cascade), → `Pen` (Cascade) |
| Migración aplicada | Hecho | `20260526190000_add_animals`; migración base squasheada en `20260524000000_init_full` (corrige orden de timestamps) |
| Relaciones inversas en `Farm` y `Pen` | Hecho | `Farm.animals Animal[]`; `Pen.animals Animal[]`; `Pen.locationHistory AnimalLocationHistory[]` |
| API `GET /farms/:farmId/animals` | Hecho | Querystring: `type`, `status`, `penId`, `search` (earTag contains); incluye `pen: {id, code, barnId}` |
| API `POST /farms/:farmId/animals` | Hecho | `assertFarmAdmin`; catch P2002 → 409; transacción: crea animal + historial + pen.status="occupied" |
| API `GET /farms/:farmId/animals/:id` | Hecho | `assertFarmTenant`; incluye `pen.barn` |
| API `PATCH /farms/:farmId/animals/:id` | Hecho | `assertFarmAdmin`; editable: breed, birthDate, weight, notes (earTag y type inmutables) |
| API `DELETE /farms/:farmId/animals/:id` | Hecho | `assertFarmAdmin`; recalcula pen.status al borrar |
| API `POST /farms/:farmId/animals/:id/status` | Hecho | `assertFarmAdmin`; máquina de estados ALIVE→DEAD/SOLD/DISCARDED; libera jaula y cierra historial en transacción |
| API `POST /farms/:farmId/animals/:id/move` | Hecho | `assertFarmTenant`; transacción: cierra historial anterior, recalcula jaula anterior, abre nuevo historial, actualiza nueva jaula; bloquea jaulas en mantenimiento |
| API `GET /farms/:farmId/animals/:id/location-history` | Hecho | `assertFarmTenant`; ordenado `enteredAt DESC`; incluye `pen.barn` |
| API compila sin errores TS | Hecho | `pnpm --filter @greeet/api exec tsc --noEmit` → OK |
| `animalsModule` registrado en `app.ts` | Hecho | Prefix `/farms` |
| Web `features/animals/types.ts` | Hecho | `AnimalType`, `AnimalStatus`, `AnimalRow`, `LocationHistoryEntry`, `PenOption`; labels + `ANIMAL_STATUS_STYLES` |
| Web `features/animals/lib/api.ts` | Hecho | `listAnimals`, `createAnimal`, `updateAnimal`, `deleteAnimal`, `transitionStatus`, `moveAnimal`, `listLocationHistory`, `listPens` |
| Web página `/animales` | Hecho | TanStack Table (earTag, tipo, estado badge, jaula, peso, raza, acciones); filtros Drawer (tipo, estado, búsqueda); íconos diferenciados: Clock/ArrowRightLeft/Ban/Trash2 |
| Web historial inline | Hecho | `Fragment` con key correcto; expande `AnimalLocationHistory` debajo de la fila al pulsar Clock |
| Web dialog crear animal | Hecho | earTag, tipo, jaula (lista pens sin mantenimiento), raza, peso, fecha nacimiento, notas |
| Web dialog editar animal | Hecho | breed, birthDate, weight, notes; earTag y tipo de solo lectura |
| Web dialog mover a jaula | Hecho | Selecciona jaula destino (sin mantenimiento), motivo opcional; invalida animales + barns + historial si estaba abierto |
| Web dialog cambiar estado | Hecho | DEAD/SOLD/DISCARDED con confirmación; variant destructive |
| Web dialog eliminar | Hecho | Confirmación con descripción del cascade; variant destructive |
| Web QR madres | Hecho | Botón QR (ícono violeta) solo en animales `MOTHER`; `AnimalQrDialog` muestra código SVG con `animal.id` + descarga SVG; `react-qr-code` instalado |
| Web middleware protege `/animales` | Hecho | `middleware.ts` + `config.matcher` |
| Web nav link "Animales" | Hecho | `layout.tsx` entre Infraestructura y Usuarios |
| Web compila sin errores TS | Hecho | `pnpm --filter @greeet/web exec tsc --noEmit` → OK |

### Modelos Prisma (Fase 2)

| Modelo | Tabla BD | Relaciones |
|--------|----------|------------|
| `Animal` | `animals` | → `Farm` (Cascade), → `Pen?` (SetNull); ← `AnimalLocationHistory[]` |
| `AnimalLocationHistory` | `animal_location_history` | → `Animal` (Cascade), → `Pen` (Cascade) |

### API endpoints (Fase 2)

```
GET    /farms/:farmId/animals[?type&status&penId&search]    any member
POST   /farms/:farmId/animals                                FARM_ADMIN
GET    /farms/:farmId/animals/:id                            any member
PATCH  /farms/:farmId/animals/:id                            FARM_ADMIN  (breed/birthDate/weight/notes)
DELETE /farms/:farmId/animals/:id                            FARM_ADMIN
POST   /farms/:farmId/animals/:id/status                     FARM_ADMIN  ← ALIVE→DEAD/SOLD/DISCARDED
POST   /farms/:farmId/animals/:id/move                       any member  ← cambio de jaula
GET    /farms/:farmId/animals/:id/location-history           any member
```

### Verificación Fase 2

- [x] `pnpm --filter @greeet/database exec prisma migrate status` → "Database schema is up to date!"
- [x] `pnpm --filter @greeet/api exec tsc --noEmit` → sin errores
- [x] `pnpm --filter @greeet/web exec tsc --noEmit` → sin errores
- [x] `GET /farms/:id/animals` sin token → `{"error":"Unauthorized"}`
- [x] Web `/animales` sin sesión → redirige a `/login`
- [x] Nav muestra "Animales" entre Infraestructura y Usuarios
- [x] React key correcto en tabla con historial expandido (Fragment con key)
- [x] Íconos de acciones diferenciados (ArrowRightLeft/Ban/Trash2)

### Siguiente paso

**Fase 3 — Observaciones + mobile QR + sync offline** (`PLAN_IMPLEMENTACION_POR_FASES.md` § Fase 3).

---

## Fase 3 — Observaciones + mobile QR + sync offline

**Estado fase**: Hecho.

### Checklist técnica Fase 3

| Item | Estado | Notas / rutas |
|------|--------|----------------|
| Prisma `ObservationType` enum | Hecho | `GENERAL`, `DEATH`, `DISEASE`, `BEHAVIOR`, `FEEDING` |
| Prisma `AlertSeverity` + `AlertType` enums | Hecho | Severity: LOW/MEDIUM/HIGH; Type: MORTALITY/DISEASE |
| Prisma `Observation` + migración | Hecho | `observations`; FK → Farm/Pen?/Animal?/User?; `recordedAt` (offline); `db push` (shadow DB conflict preexistente) |
| Prisma `Alert` + migración | Hecho | `alerts`; FK → Farm/Pen?/Animal?; `isRead`, `resolvedAt` |
| Relaciones inversas en Farm/Pen/Animal/User | Hecho | `observations`, `alerts` arrays en cada modelo |
| API `GET/POST /farms/:farmId/observations` | Hecho | any member; POST con `recordedAt` para offline sync |
| API `DELETE /farms/:farmId/observations/:id` | Hecho | `assertFarmAdmin` |
| API alerta automática al crear observación | Hecho | DEATH → MORTALITY alert si ≥2 muertes hoy; DISEASE → DISEASE alert medio |
| API `GET /farms/:farmId/alerts[?isRead]` | Hecho | any member; orden: no leídas primero |
| API `PATCH /farms/:farmId/alerts/:id/read` | Hecho | any member |
| API compila sin errores TS | Hecho | `pnpm --filter @greeet/api exec tsc --noEmit` → OK |
| `observationsModule` + `alertsModule` en `app.ts` | Hecho | prefix `/farms` |
| Web `features/observations/types.ts` | Hecho | tipos + labels + styles para observaciones y alertas |
| Web `features/observations/lib/api.ts` | Hecho | `listObservations`, `createObservation`, `deleteObservation`, `listAlerts`, `markAlertRead` |
| Web `CreateObservationDialog` | Hecho | selecciona tipo, animal vivo, jaula, notas; invalida observaciones + alertas |
| Web `ObservationsPage` | Hecho | tabla observaciones; banner de alertas no leídas con "Marcar leída"; botón borrar para admin |
| Web página `/observaciones` | Hecho | `app/(dashboard)/observaciones/page.tsx` |
| Web nav link "Observaciones" | Hecho | `layout.tsx` entre Animales y Usuarios |
| Web middleware protege `/observaciones` | Hecho | `middleware.ts` + `config.matcher` |
| Web compila sin errores TS | Hecho | `pnpm --filter @greeet/web exec tsc --noEmit` → OK |
| App `features/observations/types.ts` | Hecho | tipos + labels mobile |
| App `offline-queue.ts` | Hecho | AsyncStorage; `enqueue`, `getQueue`, `removeFromQueue` |
| App `features/observations/lib/api.ts` | Hecho | `postObservation`, `syncQueue`, `getAnimalById`, `getPenByCode` |
| App pantalla `scan.tsx` (tab) | Hecho | `expo-camera` `CameraView`; detecta PEN- vs animal ID; navega a `observe.tsx` |
| App pantalla `observe.tsx` (push) | Hecho | selecciona tipo; notas; guarda online o encola offline |
| App sync automático en home | Hecho | `useEffect` en `home.tsx` sincroniza cola al cargar |
| App tab "Escanear" | Hecho | `app-tabs.tsx` con trigger `scan` |
| `expo-camera` instalado | Hecho | `packages/app/package.json` |

### Modelos Prisma (Fase 3)

| Modelo | Tabla BD | Relaciones |
|--------|----------|------------|
| `Observation` | `observations` | → Farm (Cascade), → Pen? (SetNull), → Animal? (SetNull), → User? (SetNull) |
| `Alert` | `alerts` | → Farm (Cascade), → Pen? (SetNull), → Animal? (SetNull) |

### API endpoints (Fase 3)

```
GET    /farms/:farmId/observations[?penId&animalId&type&date]  any member
POST   /farms/:farmId/observations                              any member  ← genera alertas automáticas
DELETE /farms/:farmId/observations/:id                          FARM_ADMIN

GET    /farms/:farmId/alerts[?isRead]                           any member
PATCH  /farms/:farmId/alerts/:id/read                           any member
```

### Verificación Fase 3

- [x] `pnpm --filter @greeet/api exec tsc --noEmit` → sin errores
- [x] `pnpm --filter @greeet/web exec tsc --noEmit` → sin errores
- [x] `POST /farms/:id/observations` sin token → `{"error":"Unauthorized"}`
- [x] Web `/observaciones` sin sesión → redirige a `/login`
- [x] Nav muestra "Observaciones" entre Animales y Usuarios
- [x] `expo-camera` instalado en `packages/app`

### Siguiente paso

**Fase 4 — Pesos + medicina / inventario** (`PLAN_IMPLEMENTACION_POR_FASES.md` § Fase 4).

---

## Fase 4 — Pesos + medicina / inventario

**Estado fase**: Hecho.

### Checklist técnica Fase 4

| Item | Estado | Notas / rutas |
|------|--------|----------------|
| Prisma `InventoryCategory` enum | Hecho | MEDICINE/FOOD/TOOL/OTHER |
| Prisma `MovementType` enum | Hecho | ENTRY/EXIT/ANIMAL_TREATMENT/ADJUSTMENT/DISCARD |
| Prisma `AlertType` — `STOCK_LOW` | Hecho | enum actualizado vía `db push` |
| Prisma `WeightRecord` | Hecho | `weight_records`; → Farm/Animal/User?; `recordedAt` |
| Prisma `InventoryItem` | Hecho | `inventory_items`; `stock` Float default 0; `minStock?`; `specs?` Json |
| Prisma `InventoryMovement` | Hecho | `inventory_movements`; → Farm/Item/Animal?/User?; `diagnosis?` |
| Relaciones en Farm/Animal/User | Hecho | `weightRecords`, `inventoryItems`, `inventoryMovements` añadidos |
| `prisma db push` aplicado | Hecho | "Your database is now in sync" |
| API `GET/POST /farms/:farmId/animals/:id/weights` | Hecho | any member; POST actualiza `animal.weight` con el último valor |
| API `DELETE /farms/:farmId/animals/:id/weights/:wid` | Hecho | FARM_ADMIN |
| `weightsModule` registrado en `app.ts` | Hecho | prefix `/farms` |
| API `GET /farms/:farmId/inventory` | Hecho | any member; querystring `?category` |
| API `POST /farms/:farmId/inventory` | Hecho | FARM_ADMIN |
| API `PATCH /farms/:farmId/inventory/:id` | Hecho | FARM_ADMIN |
| API `DELETE /farms/:farmId/inventory/:id` | Hecho | FARM_ADMIN |
| API `GET /farms/:farmId/inventory/:id/movements` | Hecho | any member |
| API `POST /farms/:farmId/inventory/:id/movements` | Hecho | ENTRY/ADJUSTMENT: FARM_ADMIN; resto: any member; STOCK_LOW alert si stock ≤ minStock |
| Stock negativo bloqueado | Hecho | 400 "Stock insuficiente" en EXIT/ANIMAL_TREATMENT/DISCARD |
| `inventoryModule` registrado en `app.ts` | Hecho | prefix `/farms` |
| API compila sin errores TS | Hecho | `pnpm --filter @greeet/api exec tsc --noEmit` → OK |
| Web `features/animals/types.ts` — `WeightRecord` | Hecho | tipo añadido |
| Web `features/animals/lib/api.ts` — pesos | Hecho | `listWeights`, `addWeight`, `deleteWeight` |
| Web `AnimalWeightHistory` | Hecho | historial de pesos inline; form añadir peso; delete admin |
| Web tabla animales — botón escala | Hecho | `Scale` ícono verde; expande historial de pesos inline |
| Web `features/inventory/types.ts` | Hecho | tipos + labels + styles para items y movimientos |
| Web `features/inventory/lib/api.ts` | Hecho | `listInventory`, `createInventoryItem`, `updateInventoryItem`, `deleteInventoryItem`, `listMovements`, `addMovement` |
| Web `CreateItemDialog` | Hecho | nombre, categoría, unidad, minStock, notas |
| Web `AddMovementDialog` | Hecho | tipo (filtrado por rol), cantidad, animal+diagnóstico si ANIMAL_TREATMENT |
| Web `InventoryPage` | Hecho | tabla items con `StockIndicator` (rojo/ámbar/verde), expand historial, banner bajo stock, filtro categoría |
| Web `features/inventory/index.ts` | Hecho | re-export `InventoryPage` |
| Web página `/medicina` | Hecho | `app/(dashboard)/medicina/page.tsx` |
| Web nav link "Inventario" | Hecho | `layout.tsx` entre Observaciones y Usuarios |
| Web middleware protege `/medicina` | Hecho | `middleware.ts` + `config.matcher` |
| Web compila sin errores TS | Hecho | `pnpm --filter @greeet/web exec tsc --noEmit` → OK |

### Modelos Prisma (Fase 4)

| Modelo | Tabla BD | Relaciones |
|--------|----------|------------|
| `WeightRecord` | `weight_records` | → Farm (Cascade), → Animal (Cascade), → User? (SetNull) |
| `InventoryItem` | `inventory_items` | → Farm (Cascade); ← `InventoryMovement[]` |
| `InventoryMovement` | `inventory_movements` | → Farm/Item (Cascade), → Animal?/User? (SetNull) |

### API endpoints (Fase 4)

```
GET    /farms/:farmId/animals/:id/weights              any member
POST   /farms/:farmId/animals/:id/weights              any member  ← actualiza animal.weight
DELETE /farms/:farmId/animals/:id/weights/:wid         FARM_ADMIN

GET    /farms/:farmId/inventory[?category]             any member
POST   /farms/:farmId/inventory                        FARM_ADMIN
PATCH  /farms/:farmId/inventory/:id                    FARM_ADMIN
DELETE /farms/:farmId/inventory/:id                    FARM_ADMIN
GET    /farms/:farmId/inventory/:id/movements          any member
POST   /farms/:farmId/inventory/:id/movements          FARM_ADMIN para ENTRY/ADJUSTMENT; any member para resto
```

### Verificación Fase 4

- [x] `pnpm --filter @greeet/api exec tsc --noEmit` → sin errores
- [x] `pnpm --filter @greeet/web exec tsc --noEmit` → sin errores
- [x] Web `/medicina` sin sesión → redirige a `/login`
- [x] Nav muestra "Inventario" entre Observaciones y Usuarios

---

## Fase 5 — Alimento + stock / bolsas

**Estado fase**: Hecho.

### Checklist técnica Fase 5

| Item | Estado | Notas / rutas |
|------|--------|----------------|
| Prisma `FoodBagStatus` enum | Hecho | `SEALED`, `OPEN`, `EMPTY` |
| Prisma `FoodBag` | Hecho | `food_bags`; → Farm/InventoryItem (Cascade); `bagNumber`, `weightKg`, `status`, `openedAt?`, `emptyAt?` |
| Prisma `FoodConsumption` | Hecho | `food_consumptions`; → Farm/FoodBag (Cascade), → Pen?/User? (SetNull); `quantityKg`, `recordedAt` |
| Relaciones inversas en Farm/Pen/User/InventoryItem | Hecho | `foodBags`, `foodConsumptions` arrays |
| Inventario ENTRY FOOD crea bolsas automáticamente | Hecho | `inventory.service.ts`: si `bagCount` + `weightPerBag`, crea `FoodBag[]` en transacción |
| Web `AddMovementDialog` soporta bolsas | Hecho | Campos `bagCount`/`weightPerBag` visibles solo para ítems FOOD en ENTRY |
| API `GET /farms/:farmId/food/bags[?status&itemId]` | Hecho | any member |
| API `GET /farms/:farmId/food/bags/:bagId` | Hecho | incluye consumptions (últimos 100) |
| API `PATCH /farms/:farmId/food/bags/:bagId` | Hecho | any member; actualiza status/notes; registra openedAt/emptyAt |
| API `POST /farms/:farmId/food/bags/:bagId/consumptions` | Hecho | any member; abre bolsa SEALED automáticamente; offline con `recordedAt` |
| API `GET /farms/:farmId/food/consumptions[?bagId&penId]` | Hecho | any member |
| API `GET /farms/:farmId/food/projection` | Hecho | consumo diario (7d); días estimados restantes por bolsa activa |
| `foodModule` registrado en `app.ts` | Hecho | prefix `/farms` |
| Food controller TS correcto (`request.claims!`) | Hecho | Corregido: `FastifyRequest` genérico + non-null assertion |
| API compila sin errores TS | Hecho | `pnpm --filter @greeet/api exec tsc --noEmit` → OK |
| Web `features/food/types.ts` | Hecho | `FoodBag`, `FoodConsumption`, `StockProjectionEntry`; labels + styles |
| Web `features/food/lib/api.ts` | Hecho | `listBags`, `getBag`, `updateBag`, `addConsumption`, `listConsumptions`, `getStockProjection` |
| Web `FoodPage` (bolsas + proyección) | Hecho | tabla bolsas (expandible consumos); tab proyección con `DaysRemainingBadge`; drawer filtros; `AddConsumptionDialog`; `MarkEmptyButton` |
| Web `features/food/index.ts` | Hecho | re-export `FoodPage` |
| Web página `/almacen` | Hecho | `app/(dashboard)/almacen/page.tsx` |
| Web nav link "Almacén" | Hecho | `layout.tsx` entre Inventario y Usuarios |
| Web middleware protege `/almacen` | Hecho | `middleware.ts` + `config.matcher` |
| Web compila sin errores TS | Hecho | `pnpm --filter @greeet/web exec tsc --noEmit` → OK |

### Modelos Prisma (Fase 5)

| Modelo | Tabla BD | Relaciones |
|--------|----------|------------|
| `FoodBag` | `food_bags` | → Farm (Cascade), → InventoryItem (Cascade); ← `FoodConsumption[]` |
| `FoodConsumption` | `food_consumptions` | → Farm (Cascade), → FoodBag (Cascade), → Pen? (SetNull), → User? (SetNull) |

### API endpoints (Fase 5)

```
GET    /farms/:farmId/food/bags[?status&itemId]              any member
GET    /farms/:farmId/food/bags/:bagId                        any member  ← incluye consumptions
PATCH  /farms/:farmId/food/bags/:bagId                        any member
POST   /farms/:farmId/food/bags/:bagId/consumptions           any member  ← acepta recordedAt offline
GET    /farms/:farmId/food/consumptions[?bagId&penId]         any member
GET    /farms/:farmId/food/projection                         any member
```

### Verificación Fase 5

- [x] `pnpm --filter @greeet/api exec tsc --noEmit` → sin errores
- [x] `pnpm --filter @greeet/web exec tsc --noEmit` → sin errores
- [x] Web `/almacen` sin sesión → redirige a `/login`
- [x] Nav muestra "Almacén" entre Inventario y Usuarios

### Siguiente paso

**Fase 6 — Alertas + jobs + push** (`PLAN_IMPLEMENTACION_POR_FASES.md` § Fase 6).

---

## Módulo ventas (Bolivia) — flujo comercial completo

| Item | Estado | Archivos |
|------|--------|----------|
| Prisma: ventas + costos atribuibles | Hecho | `packages/database/prisma/schema.prisma` |
| API `modules/sales/` | Hecho | `packages/api/src/modules/sales/` |
| Web Ventas (pedido, despacho, liquidación, cobros) + `/reportes` | Hecho | `packages/web/features/sales/` |
| Panel costos en pedido; GMA; pesaje individual; cuotas | Hecho | Wizards en `features/sales/components/` |
| Economía lote + margen; app sin cierre de lote | Hecho | `batch-detail-dialog.tsx`, `batch-detail.tsx` |

**Fuera de MVP:** API Gran Paitití; facturación electrónica.

---

## Fase 6 — Alertas + tareas + push

**Estado fase**: Hecho (dispositivos y tareas); envío push real pendiente de credenciales Expo.

| Item | Estado | Notas / rutas |
|------|--------|----------------|
| Alertas automáticas | Hecho | `modules/alerts`; `STOCK_LOW` corregido (usaba `currentStock`, campo real `stock`) |
| Modelo de tareas (`FarmTask`) | Hecho | Tipo, prioridad, estado, vencimiento, responsable, jaula/lote/animal, recurrencia en días |
| API tareas | Hecho | `GET/POST /farms/:farmId/tasks`, `GET .../tasks/summary`, `PATCH .../tasks/:id`, `POST .../tasks/:id/complete`, `DELETE` |
| Recurrencia automática | Hecho | Al completar una tarea con `recurrenceDays` se crea la siguiente ocurrencia en la misma transacción |
| Web `/tareas` | Hecho | `features/tasks`: KPIs (pendientes, vencidas, hoy, mías), alta, completar, eliminar |
| App móvil `/tasks` | Hecho | `src/app/tasks.tsx` + `features/tasks`; filtro "Asignadas a mí / Toda la granja"; tarjeta de acceso en el home |
| Registro de dispositivos push | Hecho | `DeviceToken` + `POST/DELETE /farms/:farmId/devices`; `NotificationLog` para el historial de envíos |
| Envío efectivo de push (Expo) | Hecho (sin probar con dispositivo real) | `lib/push.ts` + programador `startAutomationScheduler` (cada 30 min); envía a administradores las alertas altas y `LOTE_LISTO`; deja registro en `NotificationLog`. Requiere tokens `ExponentPushToken` registrados |

---

## Fase 7 — Reportes + exportación

**Estado fase**: Hecho.

| Item | Estado | Notas |
|------|--------|-------|
| Margen por lote (ventas) | Hecho | `GET /reports/batch-margin`, web `/reportes` |
| Estado de resultados | Hecho | `GET /farms/:farmId/finance/pnl?from&to` — ingresos, costo de insumos, gastos, margen y utilidad por cabeza |
| Flujo de caja | Hecho | `GET .../finance/cash-flow` — saldo inicial/final, por día y por origen |
| Antigüedad de cobranzas | Hecho | `GET .../finance/receivables-aging` — tramos corriente/30/60/90/+90 y saldo por cliente |
| Cuentas por pagar | Hecho | `GET .../finance/payables` con los mismos tramos |
| Estado de cuenta de cliente | Hecho | `GET .../finance/customers/:customerId/statement` (debe/haber/saldo) |
| Situación crediticia | Hecho | `GET .../finance/customers/:customerId/credit` — límite, saldo, disponible, cuotas vencidas |
| Export CSV | Hecho | `GET .../finance/export/:report.csv` (`purchases`, `expenses`, `cash-movements`, `payables`, `receivables`); CSV con BOM para Excel |
| Dashboard KPI financiero | Hecho | `GET .../finance/overview` + web `/finanzas` |

---

## Fase 8 — Finanzas y contabilidad

**Estado fase**: Hecho.

### Modelos Prisma

| Modelo | Tabla BD | Para qué |
|--------|----------|----------|
| `Supplier` | `suppliers` | Proveedores con condición habitual (contado/crédito) y días |
| `Purchase` / `PurchaseLine` | `purchases`, `purchase_lines` | Compras de insumos; las líneas ligadas a un insumo suman stock y pueden generar bolsas de alimento |
| `PayableInstallment` | `payable_installments` | Cuotas por pagar de compras a crédito |
| `PurchasePayment` | `purchase_payments` | Pagos a proveedor, imputados FIFO a las cuotas |
| `Expense` | `expenses` | Gastos operativos por rubro (sueldos, servicios, transporte…) |
| `CashAccount` / `CashMovement` | `cash_accounts`, `cash_movements` | Caja y bancos: saldo con asiento y `balance_after_bob` por movimiento |

### Reglas de negocio

- **Contado** descuenta caja al instante (compra, gasto); **crédito** genera cuotas por pagar.
- Los **cobros de venta** (`recordPayment` en `modules/sales`) asientan un ingreso de caja, de modo que el flujo financiero cuadra con las ventas.
- Anular una compra revierte stock, borra cuotas y devuelve a caja lo pagado.
- Sin cuentas de caja configuradas los asientos se omiten en silencio: la granja puede operar sin llevar caja.
- `Customer` ganó `paymentTerms`, `creditLimitBob` y `creditTermDays` para ventas a crédito.

### API

```
GET/POST        /farms/:farmId/suppliers            GET/PATCH/DELETE /suppliers/:id
GET/POST        /farms/:farmId/purchases            GET/PATCH /purchases/:id
POST            /farms/:farmId/purchases/:id/cancel
POST            /farms/:farmId/purchases/:id/payments
GET/POST        /farms/:farmId/expenses             GET/PATCH/DELETE /expenses/:id
POST            /farms/:farmId/expenses/:id/pay
GET/POST        /farms/:farmId/cash-accounts        GET/PATCH/DELETE /cash-accounts/:id
POST            /farms/:farmId/cash-accounts/:id/adjustments
POST            /farms/:farmId/cash-transfers
GET             /farms/:farmId/cash-movements
GET             /farms/:farmId/finance/{overview,pnl,cash-flow,payables,receivables-aging}
GET             /farms/:farmId/finance/customers/:customerId/{statement,credit}
GET             /farms/:farmId/finance/export/:report.csv
```

Todo el módulo exige **FARM_ADMIN** (`assertTenant` + `assertAdmin`).

### Web

`/finanzas` (resumen + estado de resultados + flujo de caja), `/finanzas/compras`, `/finanzas/gastos`,
`/finanzas/proveedores`, `/finanzas/caja`, `/finanzas/por-pagar`, `/finanzas/cobranzas` —
todas bajo `features/finance`, en el grupo **Comercial** del sidebar.

---

## Fase 9 — SaaS: planes, suscripciones y facturación

**Estado fase**: Hecho (cobro manual; sin pasarela de pago).

| Item | Estado | Notas |
|------|--------|-------|
| `Plan` | Hecho | Precio, ciclo mensual/anual, días de prueba, límites (usuarios/animales/galpones) y `features[]` |
| `Subscription` | Hecho | Una por granja; estados `TRIALING/ACTIVE/PAST_DUE/SUSPENDED/CANCELLED` |
| `SubscriptionInvoice` | Hecho | Numeración `SUB-<año>-#####`; vencimiento a 15 días |
| API plataforma | Hecho | `/admin/plans`, `/admin/subscriptions`, `/admin/farms/:farmId/subscription[/status|/renew]`, `/admin/invoices`, `/admin/invoices/:id/pay`, `/admin/billing/dunning`, `/admin/metrics` |
| Morosidad | Hecho | `POST /admin/billing/dunning` marca facturas vencidas y pasa suscripciones a `PAST_DUE`; un pago completo reactiva la suscripción |
| Métricas SaaS | Hecho | MRR (anual normalizado a mensual), ARR, granjas activas, cobrado del mes, por cobrar |
| Vista de la granja | Hecho | `GET /farms/:farmId/subscription` — plan, días restantes y uso vs. límites |
| Web `/plataforma` | Hecho | `features/platform`, sólo SuperAdmin (grupo "Plataforma" del sidebar) |
| Pasarela de pago | Pendiente | Hoy el cobro se registra a mano desde `/plataforma` |

---

## Fase 10 — Navegación / polish invitaciones

_(Pendiente.)_

---

## Fases 11–12 — Testing + deploy

_(Pendiente.)_

---

## Registro de cambios (reciente)

| Fecha | Cambio |
|-------|--------|
| 2026-10-18 | **Revisión flujo madre → venta** (`FLUJO_MADRE_A_VENTA.md`): correcciones de ventas (pedido no se liquida con despacho parcial, no se cancela con despachos, cobros validados, cuotas ajustadas a la liquidación, lotes manuales), peso de lote ya no pisa la cantidad, baja de madre cierra su ciclo, validación de transiciones del ciclo, camada (momificados/adoptados/cedidos/muertos en lactancia), cuarentena, servicio+traslado atómico, costos con cadena de lotes y gastos del lote |
| 2026-10-18 | **Automatización**: `flow-automation.service` (cada 30 min) genera alertas `LOTE_LISTO`/`MADRE_VACIA`/`LOTE_ESTANCIA`, tareas (parto, destete, pesaje) y tareas del calendario sanitario; push Expo; cuotas vencidas pasan a `OVERDUE` |
| 2026-10-18 | **Comparativo, genética y sanidad**: `GET /stats/benchmark` (promedios anónimos, mín. 3 granjas), `GET /stats/boar-performance`, `GET /stats/mother-productivity`; `Animal.line/sireId/damId`; `HealthProtocol` + `/farms/:id/health-protocols`; web Reportes y Medicina → Calendario sanitario |
| 2026-10-18 | **App sin conexión**: `features/offline` (cola de envíos con `Idempotency-Key`, copia local de lecturas, banner); API `plugins/idempotency.ts`; app: dividir/cerrar lote, lote externo, pantalla Ventas y cobros (solo consulta) |
| 2026-10-18 | **Migraciones** `20261018120000_add_alert_lote_listo` y `20261018130000_add_genetics_health_protocols` (idempotentes, aplicadas en la base local con `prisma db execute`). Enum `AlertType` alineado con valores que ya existían en bases de otra línea de trabajo. **Web build**: arreglados 3 errores de tipos previos y `Suspense` en `/ventas/despachos` |
| 2026-10-18 | **Base local alineada** con `schema.prisma` (respaldo previo en `backups/`), historial `_prisma_migrations` rehecho; 24 tablas ajenas eliminadas; `farm_tasks`, `notification_logs`, `purchase_payments` y finanzas creadas |
| 2026-10-18 | **Paridad con Agriness S4**: madres nodrizas (`FosterTransfer`), tipos de pérdida reproductiva (`ReproLossType`), grupos de servicio semanales (`ServiceGroup`), costo por lechón destetado que pasa al lote como costo de origen, validación de valores imposibles y bloqueo de registros antiguos (`Farm.retroactiveLimitDays`, `lib/data-quality.ts`); migración `20261018140000_add_agriness_parity`. Fix: `userId` de acciones de lotes y ventas |
| 2026-10-19 | **Superadmin: módulos por empresa + roles/puestos con permisos**: catálogo extensible (`core/modules.ts`), `Farm.enabledModules`, modelos `Role` y `MembershipRole` (un usuario puede tener varios roles), hook global `plugins/access-guard.ts` que aplica módulo y permiso en cada ruta de granja, `/auth/me` con `access`; web: Plataforma → Empresas (crear con módulos, configurar), Configuración → Roles, usuarios multi-rol, menú y bloqueo por permisos; app: `canPerform` por permisos. Migración `20261019100000_add_roles_modules`. Guía de diagnóstico y vista 3D del galpón también añadidas |
| 2026-10-19 | **Seguridad y rendimiento**: límite de intentos de login y tope por IP, idempotencia ligada al usuario, validación de referencias en tareas, secreto JWT/CORS estrictos en producción, cabeceras (API y web), cambio de contraseña y mínimo de 8, `next` 16.3.8 y `fastify` 5.12.7, caché de pertenencia a granja e índices (`20261019110000_add_perf_indexes`) |
| 2026-09-24 | **Capa SaaS**: `Plan`/`Subscription`/`SubscriptionInvoice`; `modules/billing` bajo `/admin`; métricas MRR/ARR; morosidad; web `/plataforma`; `GET /farms/:farmId/subscription` con uso vs. límites; planes BASIC/PRO/ENTERPRISE en el seed |
| 2026-09-24 | **Tareas + push**: `FarmTask` con recurrencia, `DeviceToken`, `NotificationLog`; `modules/tasks`; web `/tareas`; app `src/app/tasks.tsx` + tarjeta en el home |
| 2026-09-24 | **Finanzas/contabilidad**: proveedores, compras (contado/crédito con cuotas y alta de stock), gastos, caja y bancos con asiento por movimiento; P&L, flujo de caja, aging de cobros y pagos, estado de cuenta, export CSV; los cobros de venta ahora asientan ingreso de caja; `Customer` con límite y plazo de crédito |
| 2026-09-24 | **Migración `20260918120000_add_finance_tasks_saas`**: idempotente (`CREATE … IF NOT EXISTS` + bloques `DO` para tipos y FKs); cubre también las tablas de ventas que nunca llegaron a tener migración |
| 2026-09-24 | **Fixes de tipos preexistentes**: `alerts.service` usaba `currentStock` (campo real `stock`) y `animals.service` filtraba ciclos con strings en vez del enum `CycleStatus` |
| 2026-06-17 | **Monitor web ↔ app**: tab NURSERY renombrada a **Destete**; banner destetes pendientes (`GET pending-weanings`); clic lote → `BatchDetailDialog`; jaula vacía en destete/recría/engorde → `MonitorNewBatchDialog`; celdas madre con ciclo (gestación/lactancia/DESTETAR); lotes sin jaula clicables — `features/animals/components/monitor-page.tsx`, `pending-weanings-banner.tsx`, `monitor-new-batch-dialog.tsx` |
| 2026-06-17 | **Módulo ventas Bolivia**: schema completo (pedido → despacho con pesaje/GMA → liquidación matadero → cobros/cuotas); API `modules/sales/`; web Ventas + reporte margen; costos `batchId`/`unitCostBob`; app sin cierre de lote |
| 2026-06-17 | **Baja de lote**: endpoint `POST /batches/:id/events` (`MORTALITY`) faltaba en API → 404; decrementa `currentQuantity`, cierra lote si llega a 0, libera jaula; baja de madre con `assertTenant` |
| 2026-06-17 | **Destetes pendientes parciales**: `pending-weanings` devuelve `assignedCount`/`remainingCount`; el banner resta lotes ya creados; validación si cantidad supera lo pendiente |
| 2026-06-17 | **Clasificación de lote (pesado/mediano/liviano)**: enum `BatchWeightTier` + columna `weight_tier` en `animal_batches`; obligatorio al crear lote de destete; selector en `NewBatchSheet`; visible en detalle de lote |
| 2026-06-17 | **Destete → lotes con contexto de peso**: columna `avg_weaning_weight_kg` en `reproductive_cycles`; captura en destete (app + web); `pending-weanings` enriquecido (nacidos, pesos nac/destete, lactancia, notas); banner + `NewBatchSheet` muestran referencia y prefieren qty/peso; fix `createWeaningBatch` enlaza ciclo ya `WEANED` sin lote |
| 2026-05-26 | **Fase 5 completa**: `FoodBag`/`FoodConsumption` Prisma; API `food.controller.ts` (CRUD bolsas + consumos + proyección); web `/almacen` (`FoodPage`: tabla bolsas expandible, tab proyección con días restantes, filtros); nav "Almacén"; middleware `/almacen`; food controller TS corregido (`request.claims!`) |
| 2026-05-26 | **Fase 4 completa**: `WeightRecord`/`InventoryItem`/`InventoryMovement` Prisma; API `weights.plugin.ts` + `inventory.plugin.ts` (pesos por animal + movimientos con control de stock); web `/medicina` (tabla inventario, indicador stock, historial expandible, dialog movimientos); historial pesos inline en tabla animales (ícono Scale) |
| 2026-05-26 | **Fase 3 completa**: `Observation`/`Alert` Prisma + enums; API `observations.plugin.ts` + `alerts.plugin.ts` (CRUD + alertas automáticas); web `/observaciones` (tabla, banner alertas, dialog crear); mobile `scan.tsx` (expo-camera QR), `observe.tsx` (registro + offline queue), sync en home |
| 2026-05-26 | **QR madres**: `AnimalQrDialog` con `react-qr-code`; botón QR violeta en tabla solo para `MOTHER`; QR encodes `animal.id` (escaneable desde app Fase 3); descarga SVG |
| 2026-05-26 | **Fase 2 completa**: `Animal`/`AnimalLocationHistory` Prisma + migraciones; API `animals.plugin.ts` (CRUD + estado + mover + historial); web `/animales` (tabla, filtros drawer, historial inline, 5 dialogs); bugs corregidos: Fragment key + íconos diferenciados |
| 2026-05-25 | **Fase 1 completa**: `Environment`/`Barn`/`Pen` Prisma + migración; API Fastify `infrastructure.plugin.ts`; web `/infraestructura` con mapa visual de jaulas, dialogs CRUD, tabs Ambientes/Galpones/Mapa |
| 2026-05-26 | **Fase 0 cerrada** (checklist verificación marcada). IAM en **inglés**: Prisma `User`/`Farm`/`FarmMembership`, migración `20260526180000_init_english_schema`, API `/farms`, `/admin/farms`, JWT `platformLevel`/`activeFarmId`, web/app DTO camelCase; regla **`greeet-code-standards.mdc`**. |
| 2026-05-26 | **`packages/api`**: **Fastify** (antes Express); `src/` en **`modules/`**, **`core/`**, **`plugins/`**, **`config/`**, más **`app.ts`** y **`server.ts`**. Prisma/`@greeet/database` igual. |
| 2026-05-25 | **Fase 0** código app/web/API: **`packages/app`** login + JWT + **`select-farm`** + tabs `(main)/home` y `explore`; API **CORS** (`CORS_EXTRA_ORIGINS`, `Origin` opcional para mobile); ESLint (`eslint-config-expo`) en la app |
| 2026-05-24 | Web: `/usuarios`, middleware, QueryProvider root; API: rutas **`/admin/granjas/:granjaId/usuarios`** para SuperAdmin; scripts `docker:up`, `db:migrate`, `db:seed`, `db:migrate:dev` en raíz |
| 2026-05-25 | Plan Fase 0: auth **solo en `packages/api`** (sin NextAuth para validar); health en API; `IMPLEMENTATION_PROGRESS` alineado con usuarios/roles/SuperAdmin y login público único |
| 2026-05-25 | Reglas `.mdc` actualizadas (`greeet-core`, `greeet-backend-api`, `greeet-web-shadcn-tanstack`) |
| 2026-05-25 | Creado monorepo inicial y `IMPLEMENTATION_PROGRESS.md` |

---

_Completar filas tras cada PR o sesión significativa._
