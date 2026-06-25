# PLAN DE IMPLEMENTACIÓN POR FASES
## SaaS Gestión Granjas Porcinas - Optimizado para Tokens

**Versión**: 1.0  
**Fecha**: Mayo 2025  
**Objetivo**: Implementación en 12 semanas con máxima eficiencia de tokens

---

## TABLA DE CONTENIDOS

1. [Estrategia de Economía de Tokens](#1-estrategia-de-economía-de-tokens)
2. [Recomendaciones: Claude Code vs Cursor Composer](#2-recomendaciones-claude-code-vs-cursor-composer)
3. [Plan Detallado por Fases](#3-plan-detallado-por-fases)
4. [Checklist por Fase](#4-checklist-por-fase)
5. [Comandos y Scripts Reutilizables](#5-comandos-y-scripts-reutilizables)

---

## 1. ESTRATEGIA DE ECONOMÍA DE TOKENS

### 1.1 Principios Clave

**NUNCA repetir contexto**:
- Una vez definido Prisma schema → no volver a pedirlo
- Una vez creado middleware → reutilizar en todos los endpoints
- Componentes genéricos → extender, no recrear

**Usar templates**:
- Template de endpoint → copiar-pegar-adaptar
- Template de componente → reutilizar patrones
- Template de test → mismo patrón para todo

**Modularidad radical**:
- Carpetas por feature (auth, animals, inventory)
- Cada feature completamente independiente
- Reutilizar tipos, hooks, utilitarios

**Documentación local**:
- Guardar decisiones en comentarios del código
- README en cada carpeta
- Archivo `ARQUITECTURA.md` en cada feature

### 1.2 Estimación de Tokens por Fase

| Fase | Tarea | Tokens Est. | Herramienta |
|------|-------|-----------|-------------|
| 0 | Setup inicial | 2,000 | Cursor + CLI |
| 1 | Infraestructura | 8,000 | Cursor Composer |
| 2 | Animales | 6,000 | Cursor Composer |
| 3 | Observaciones | 7,000 | Cursor Composer |
| 4 | Pesos + Medicina | 6,000 | Cursor Composer |
| 5 | Alimento + Stock | 8,000 | Cursor Composer |
| 6 | Alertas | 4,000 | Cursor Composer |
| 7 | Reportes | 5,000 | Cursor Composer |
| 8 | Mobile App | 10,000 | Claude Code + RN docs |
| 9 | Testing | 4,000 | Cursor Composer |
| 10 | Deploy + Docs | 3,000 | Cursor + CLI |

**TOTAL**: ~63,000 tokens (con plan Pro o Teams es manejable)

---

## 2. RECOMENDACIONES: CLAUDE CODE VS CURSOR COMPOSER

### 2.1 USAR CURSOR COMPOSER PARA:

✅ **Mejor para economía de tokens**

| Tipo de Tarea | Por Qué | Cómo |
|---|---|---|
| **CRUD simples** (animales, inventario, almacén) | Composer entiende contexto del archivo, menos pre-contexto | Abre archivo, marca rango, pide cambio específico |
| **Endpoints API** repetitivos | Template → adaptar → siguiente | Crea endpoint base, luego replica |
| **Componentes React** reutilizables | Usa componentes existentes como referencia | Abre archivo existente, pide variación |
| **Modificaciones menores** | No necesita recontextualizar | Apunta a línea específica |
| **Migraciones Prisma** | Compositor ve schema completo | Abre schema.prisma, pide migración |
| **Testing** (unit, integration) | Usa fixtures existentes | Template → adaptar |
| **Documentación código** | Agrega comentarios a existentes | Marca función, pide documentar |

**Costo típico Composer**: 500-2,000 tokens por tarea

---

### 2.2 USAR CLAUDE CODE PARA:

✅ **Mejor para problemas complejos y arquitectura**

| Tipo de Tarea | Por Qué | Cómo |
|---|---|---|
| **Arquitectura inicial** (carpetas, estructura) | Necesita contexto global | Pasa PRD, pide estructura |
| **Decisiones de diseño** complejas | Explica trade-offs | Plantea opciones |
| **Problemas de integración** (auth + multi-tenant) | Múltiples archivos interactuando | Puede analizar varios archivos |
| **Optimización performance** | Necesita visión holística | Analiza bottlenecks |
| **Bug difícil** (race condition, async) | Requiere análisis profundo | Explica el problema |
| **Refactoring masivo** | Cambia múltiples componentes | Coordina cambios |

**Costo típico Code**: 3,000-8,000 tokens por tarea

---

### 2.3 ESTRATEGIA RECOMENDADA

```
FASE 0: Claude Code (~2,000 tokens)
  └─ Setup arquitectura global

FASES 1-7: Cursor Composer (~40,000 tokens)
  └─ 90% de desarrollo CRUD, endpoints, componentes

FASE 8: Cursor Composer + Claude Code (~10,000 tokens)
  └─ Mobile es más complejo

FASES 9-10: Cursor Composer (~7,000 tokens)
  └─ Testing, docs, deploy
```

---

## 3. PLAN DETALLADO POR FASES

---

## FASE 0: SETUP INICIAL (Semana 1)

### 0.1 Objetivo
Base del monorepo, Docker (Postgres + Redis), Prisma + **IAM en base de datos**, **`packages/api` como único dueño de autenticación y autorización**, web/app como clientes (`fetch` / TanStack Query con token o cookie).

**Ámbito útil público**: solo **`POST /auth/login`** (y a futuro recuperación de contraseña si se prioriza). **No** hay registro público de usuarios ni granjas: **SuperAdmin** provisiona granjas y admins mediante rutas **`/admin/*`** en la misma API (autenticado).

### Qué incluye esta fase (checklist ejecutiva)

| Entregable | Dónde |
|------------|--------|
| Estructura + env | monorepo, `packages/web`, `packages/api`, `packages/app`, `packages/database` (opcional) |
| Docker Postgres + Redis | raíz repo |
| Prisma schema + migración inicial IAM | típicamente junto al API o `packages/database` |
| **Login, JWT (o sesión cookie httpOnly desde API), `GET/PATCH /auth/me`, granja activa** | **`packages/api`** |
| **Rutas `/admin/*` (SuperAdmin: granjas, alta admin inicial)** | **`packages/api`** |
| **CRUD miembros** `GET/PATCH .../granjas/:granjaId/usuarios` | **`packages/api`** |
| `GET /health` | **`packages/api`** |
| Middleware Next: páginas privadas ≠ `/login`; redirige sin cookie/token | **`packages/web`** |
| Pantalla **`/login`** + **`/usuarios`** (admin granja); cliente llama solo a API | **`packages/web`** |
| Expo: login + selector de granja | **`packages/app`** |

---

### 0.2 Tareas

#### TAREA 0.1: Crear Estructura de Carpetas
**Herramienta**: Cursor (CLI) o terminal directa  
**Tokens**: ~100  
**Tiempo**: 15 min

```bash
# Crear estructura
mkdir -p saas-porcino/{apps,packages}
mkdir -p apps/{web,mobile,api}
mkdir -p packages/{database,types,utils}

# Copiar templates
cp templates/next.config.js apps/web/
cp templates/tsconfig.json apps/
```

**Archivo a crear**: `saas-porcino/STRUCTURE.md`

---

#### TAREA 0.2: Setup PostgreSQL + Redis (Docker Compose)
**Herramienta**: Cursor  
**Tokens**: ~300  
**Tiempo**: 30 min

**Archivo a crear**: `docker-compose.yml`

```yaml
version: '3.8'
services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: porcino
      POSTGRES_PASSWORD: porcino_dev
      POSTGRES_DB: porcino_db
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

**Comando**:
```bash
docker-compose up -d
```

---

#### TAREA 0.3: Setup Next.js + TypeScript
**Herramienta**: Cursor  
**Tokens**: ~500  
**Tiempo**: 45 min

**En terminal**:
```bash
cd apps/web
npx create-next-app@14 . --typescript --tailwind --app

# Instalaciones adicionales
npm install \
  @prisma/client \
  next-auth \
  @tanstack/react-query \
  @tanstack/react-table \
  zod \
  recharts \
  shadcn-ui
```

**Archivo a crear**: `apps/web/.env.local`

```
DATABASE_URL="postgresql://porcino:porcino_dev@localhost:5432/porcino_db"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="dev-secret-key-change-in-production"
REDIS_URL="redis://localhost:6379"
```

---

#### TAREA 0.4: Setup Prisma
**Herramienta**: Claude Code  
**Tokens**: ~1,000  
**Tiempo**: 1 hora

**Pasos**:
1. Claude Code: Pasa PRD + pide schema Prisma COMPLETO
2. Crear archivo: `packages/database/schema.prisma`
3. Ejecutar migraciones:

```bash
cd packages/database
npx prisma migrate dev --name init
npx prisma generate
```

**Archivo base a generar**: `schema.prisma` (ver PRD_FINAL_COMPLETO.md sección 8)

---

#### TAREA 0.5: Autenticación en `packages/api` (sin NextAuth para validar usuarios)

**Regla**: login, contraseñas, JWT/sesión, roles y membresías se implementan **solo en la API Fastify** (`packages/api`). La web es cliente (formulario → `fetch` a la API).

**Herramienta**: Cursor + Fastify  
**Tokens**: ~800  
**Tiempo**: ~2 h

**Rutas en `packages/api`** (prefijos ejemplo; puede ser `/api/v1/...`):

- `POST /auth/login` — público.
- `POST /auth/logout`
- `GET /auth/me` — membresías, `active_granja_id`, flag SuperAdmin.
- `PATCH /auth/me/granja-activa`
- **`/admin/*`** — crear **Granja**, primer **`ADMIN_GRANJA`**, etc.; solo **`nivel_plataforma === "superadmin"`**.

**Sin registro público**: no existen endpoints abiertos de “crear cuenta” ni “crear granja” para cualquiera.

---

#### TAREA 0.6: Health en `packages/api`

**Herramienta**: Cursor  
**Tokens**: ~150  
**Tiempo**: 20 min

`GET /health` en **`packages/api`**. La web no duplica este endpoint salvo proxy de desarrollo.

```bash
curl http://localhost:3001/health
```

---

#### TAREA 0.7: Web `middleware.ts` + guard JWT en API

**En `packages/web`**: páginas **públicas** = `/login` (y assets). Resto sin señal de sesión → redirect `/login`. (La comprobación real de JWT y tenant es **en la API**.)

**En `packages/api`**: middleware JWT en todas las rutas protegidas; validar **`granjaId`** de URL contra membresías al implementar rutas `/granjas/:id/...`.

**Herramienta**: Cursor  
**Tokens**: ~500  
**Tiempo**: ~1 h

---

#### TAREA 0.8: Modelo IAM en Prisma (`Usuario` + `GranjaMiembro` + `RolGranja`)
**Herramienta**: Claude Code o Cursor Composer  
**Tokens**: ~900  
**Tiempo**: 1.5 horas

**Objetivo**: Alinear schema con `PRD_FINAL_COMPLETO.md` §8 y §4.2–4.3 (sin `granja_id` único en usuario; rol por tenant en `GranjaMiembro`; `nivel_plataforma` para SuperAdmin).

**Entregables**:
- Migración Prisma y `prisma generate`
- Seed opcional: `superadmin@...` + primera granja + `ADMIN_GRANJA`

**Estimado**: 900 tokens

---

#### TAREA 0.9: API + UI usuarios / membresías (todo vía `packages/api`)

**Endpoints** (ver PRD §9.13 y §9.1) **en la API Fastify**:
- `GET/PATCH /auth/me`, `PATCH /auth/me/granja-activa`
- CRUD `GET/POST/PATCH/DELETE` bajo `/granjas/:granjaId/usuarios` (o prefijo versionado)

**Web** (`packages/web`):
- `features/auth` + página `/login` (TanStack Query mutation → `POST …/auth/login`)
- `(dashboard)/usuarios` — solo llamadas a la API; alta/edición en **Dialog** (reglas shadcn).

**Mobile**: login + selector de granja si hay varias membresías (mismos endpoints).

---

### 0.3 Verificación

```bash
✓ docker-compose up -d
✓ pnpm dev:api && curl http://localhost:3001/health
✓ pnpm dev:web    # Next — solo UI; login apunta a URL de la API (env)
✓ npx prisma studio  # Usuario, Granja, GranjaMiembro
✓ POST …/auth/login → token/cookie; GET …/auth/me → membresías + granja activa
✓ SuperAdmin vía …/admin/* puede provisionar granja + admin (sin registro público)
✓ Admin granja crea otro usuario desde /usuarios (contra la API)
```

### 0.4 Resumen Tokens Fase 0

| Tarea | Tokens | Total |
|-------|--------|-------|
| 0.1 - Estructura | 100 | 100 |
| 0.2 - Docker | 300 | 400 |
| 0.3 - Next.js | 500 | 900 |
| 0.4 - Prisma (Claude Code) | 1,000 | 1,900 |
| 0.5 - Auth API Fastify | 800 | 2,700 |
| 0.6 - Health API | 150 | 2,850 |
| 0.7 - Middleware web + guard API | 500 | 3,350 |
| 0.8 - IAM Prisma | 900 | 4,250 |
| 0.9 - API + UI usuarios | 1,000 | 5,250 |
| **TOTAL FASE 0** | | **~5,250 tokens** |

---

## FASE 1: INFRAESTRUCTURA FÍSICA (Semanas 2-3)

### 1.1 Objetivo
Crear galpones, jaulas, matriz de ubicación, códigos QR

### 1.2 Arquitectura

```
Feature: /apps/web/src/features/infrastructure/
  ├── api/
  │   ├── ambientes.ts
  │   ├── galpones.ts
  │   └── jaulas.ts
  ├── components/
  │   ├── MapaGalpon.tsx
  │   ├── FormularioGalpon.tsx
  │   └── TablaJaulas.tsx
  ├── hooks/
  │   ├── useAmbientes.ts
  │   ├── useGalpones.ts
  │   └── useJaulas.ts
  ├── types.ts
  └── README.md
```

### 1.3 Tareas

#### TAREA 1.1: Endpoints CRUD Ambientes
**Herramienta**: Cursor Composer  
**Tokens**: ~800  
**Tiempo**: 1 hora

**Crear**: `apps/web/src/app/api/granjas/[granjaId]/ambientes/route.ts`

**Pedir a Cursor**:
```
"Crea endpoints CRUD para Ambientes:
- POST crear ambiente
- GET listar ambientes
- GET detalles ambiente
- PUT editar ambiente

Usa este schema:
[COPIAR Ambiente del PRD sección 8.2]

Incluye:
- Validación con Zod
- Multi-tenant check
- Error handling
- Timestamps"
```

**Estimado**: 800 tokens

---

#### TAREA 1.2: Endpoints CRUD Galpones
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Basarse en**: Endpoints de Ambientes (reutilizar patrón)

**Adicional**: Lógica de matriz (filas × columnas)

```typescript
// En POST galpones, cuando layout_tipo === "matriz"
if (data.layout_tipo === "matriz") {
  const jaulas = [];
  for (let f = 1; f <= data.numero_filas; f++) {
    for (let c = 1; c <= data.numero_columnas; c++) {
      jaulas.push({
        codigo_jaula: `JAULA_${f}_${c}`,
        ubicacion_fila: f,
        ubicacion_columna: c,
        // ... resto
      });
    }
  }
  await db.jaulaCorral.createMany({ data: jaulas });
}
```

**Estimado**: 1,000 tokens

---

#### TAREA 1.3: Endpoints CRUD Jaulas + Generación QR
**Herramienta**: Cursor Composer  
**Tokens**: ~1,200  
**Tiempo**: 1.5 horas

**Includes**:
- Generar QR para cada jaula
- Endpoint GET /api/.../jaulas/qr/:codigo
- Ocupación de jaulas

**Código QR**:
```typescript
import QRCode from "qrcode"

const qr = await QRCode.toDataURL(codigo_jaula)
// Guardar en S3
```

**Estimado**: 1,200 tokens

---

#### TAREA 1.4: Componente Mapa de Galpón (Web)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,500  
**Tiempo**: 2 horas

**Crear**: `apps/web/src/features/infrastructure/components/MapaGalpon.tsx`

**Funcionalidad**:
- Renderizar matriz interactiva
- Mostrar madre + lechones por jaula
- Estados visuales (✓OK, ⚠Alerta, ❌Problema)
- Click para ver detalles

**Estimado**: 1,500 tokens

---

#### TAREA 1.5: Dashboard Infraestructura
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Página**: `apps/web/src/app/(dashboard)/infraestructura/page.tsx`

**Componentes**:
- Selector de ambiente
- Selector de galpón
- Mapa (de tarea 1.4)
- Tabla de jaulas
- Acciones rápidas

**Estimado**: 1,000 tokens

---

#### TAREA 1.6: Tipos TypeScript compartidos
**Herramienta**: Cursor  
**Tokens**: ~400  
**Tiempo**: 45 min

**Crear**: `packages/types/infrastructure.ts`

```typescript
export type Ambiente = {
  id: string
  granja_id: string
  nombre: string
  tipo: string
  // ... resto del schema
}

export type Galpon = {
  // ... mismo patrón
}

export type JaulaCorral = {
  // ... mismo patrón
}
```

**Reutilizable en web y mobile**

**Estimado**: 400 tokens

---

### 1.4 Resumen Tokens Fase 1

| Tarea | Tokens | Total |
|-------|--------|-------|
| 1.1 - Ambientes endpoints | 800 | 800 |
| 1.2 - Galpones endpoints | 1,000 | 1,800 |
| 1.3 - Jaulas + QR | 1,200 | 3,000 |
| 1.4 - Mapa visual | 1,500 | 4,500 |
| 1.5 - Dashboard | 1,000 | 5,500 |
| 1.6 - Tipos TS | 400 | 5,900 |
| **TOTAL FASE 1** | | **~5,900 tokens** |

---

## FASE 2: ANIMALES (Semanas 4-5)

### 2.1 Objetivo
CRUD animales, asignación a jaulas, historial de ubicación, trazabilidad

### 2.2 Tareas

#### TAREA 2.1: Endpoints CRUD Animales
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Crear**: `apps/web/src/app/api/granjas/[granjaId]/animales/route.ts`

**Reutilizar patrón de Ambientes y Galpones**

**Especial**:
- Al crear animal: generar numero_oreja + codigo_qr automáticamente
- Al asignar jaula: actualizar historial_ubicacion

**Estimado**: 1,000 tokens

---

#### TAREA 2.2: Endpoint Cambiar Ubicación Animal
**Herramienta**: Cursor Composer  
**Tokens**: ~800  
**Tiempo**: 1 hora

**Endpoint**: `PUT /api/.../animales/:id/cambiar-ubicacion`

**Lógica**:
- Validar que jaula destino existe
- Validar capacidad jaula
- Actualizar animal.jaula_corral_id
- Registrar en historial_ubicacion
- Crear en AuditLog

**Estimado**: 800 tokens

---

#### TAREA 2.3: Endpoints Trazabilidad
**Herramienta**: Cursor Composer  
**Tokens**: ~700  
**Tiempo**: 1 hora

**Endpoints**:
- GET /api/.../animales/:id/historial-ubicacion
- GET /api/.../animales/:id/pesos
- GET /api/.../animales/:id/observaciones
- GET /api/.../animales/:id/medicinas

**Patrón**: Retornar array ordenado por fecha DESC

**Estimado**: 700 tokens

---

#### TAREA 2.4: Componentes UI Animales
**Herramienta**: Cursor Composer  
**Tokens**: ~1,200  
**Tiempo**: 1.5 horas

**Componentes**:
- TablaAnimales.tsx (Tanstack Table)
- FormularioAnimal.tsx
- TarjetaAnimal.tsx (vista individual)
- TimelineHistorial.tsx (ubicaciones)

**Estimado**: 1,200 tokens

---

#### TAREA 2.5: Página Animales
**Herramienta**: Cursor Composer  
**Tokens**: ~800  
**Tiempo**: 1 hora

**Página**: `apps/web/src/app/(dashboard)/animales/page.tsx`

**Features**:
- Listar animales con filtros
- Búsqueda por numero_oreja
- Ver detalles animal (modal/página)
- Cambiar ubicación (modal)
- Ver trazabilidad completa

**Estimado**: 800 tokens

---

### 2.3 Resumen Tokens Fase 2

| Tarea | Tokens | Total |
|-------|--------|-------|
| 2.1 - CRUD Animales | 1,000 | 1,000 |
| 2.2 - Cambiar ubicación | 800 | 1,800 |
| 2.3 - Trazabilidad endpoints | 700 | 2,500 |
| 2.4 - Componentes UI | 1,200 | 3,700 |
| 2.5 - Página animales | 800 | 4,500 |
| **TOTAL FASE 2** | | **~4,500 tokens** |

---

## FASE 3: OBSERVACIONES DIARIAS (Semanas 6-7)

### 3.1 Objetivo
Registrar observaciones (muertes, enfermedad, comportamiento), app mobile con QR

### 3.2 Tareas

#### TAREA 3.1: Endpoints Observaciones
**Herramienta**: Cursor Composer  
**Tokens**: ~900  
**Tiempo**: 1.5 horas

**Crear**: `apps/web/src/app/api/granjas/[granjaId]/observaciones/route.ts`

**POST observacion**:
- Validar jaula existe
- Registrar detalles (limpieza, agua, alimento, etc.)
- Generar alertas automáticamente
- Guardar fotos en S3

**Estimado**: 900 tokens

---

#### TAREA 3.2: Lógica de Alertas (en creación de observacion)
**Herramienta**: Claude Code  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Crear**: `apps/web/src/lib/alertas-engine.ts`

```typescript
export async function generarAlertasObservacion(observacion) {
  // Si tipo === "muerte"
  if (observacion.tipo === "muerte") {
    const muertes_hoy = await countMuertas(observacion.jaula_corral_id, today)
    if (muertes_hoy > 1) {
      await crearAlerta({
        tipo: "MORTALIDAD",
        severidad: "ALTA",
        jaula_corral_id: observacion.jaula_corral_id
      })
    }
  }
  
  // Si tipo === "enfermedad"
  if (observacion.animal_detalles?.enfermedad_visible) {
    await crearAlerta({
      tipo: "ENFERMEDAD",
      severidad: "MEDIA",
      animal_id: observacion.animal_id
    })
  }
}
```

**Estimado**: 1,000 tokens

---

#### TAREA 3.3: Componentes Web Observaciones
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Componentes**:
- FormularioObservacion.tsx
- HistorialObservaciones.tsx
- TablaObservaciones.tsx

**Estimado**: 1,000 tokens

---

#### TAREA 3.4: Setup Mobile (React Native + Expo)
**Herramienta**: Cursor  
**Tokens**: ~400  
**Tiempo**: 45 min

**En terminal**:
```bash
cd apps/mobile
npx create-expo-app .
npm install \
  @react-navigation/native \
  expo-camera \
  expo-barcode-scanner \
  @tanstack/react-query \
  axios
```

**Estructura**:
```
apps/mobile/src/
├── screens/
│   ├── LoginScreen.tsx
│   ├── DashboardScreen.tsx
│   └── ...
├── components/
├── lib/
│   ├── api.ts
│   ├── storage.ts
│   └── sync.ts
└── navigation/
```

**Estimado**: 400 tokens

---

#### TAREA 3.5: Screen Scan QR (Mobile)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,500  
**Tiempo**: 2 horas

**Crear**: `apps/mobile/src/screens/ScanQRScreen.tsx`

**Features**:
- Usar expo-camera para capturar
- Procesar QR
- Mostrar datos jaula/animal
- Navegar a registro observación

**Incluye**:
- Fallback manual (typing jaula code)
- Manejo de errores
- Vibración/sonido al escanear

**Estimado**: 1,500 tokens

---

#### TAREA 3.6: Screen Registrar Observación (Mobile)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,200  
**Tiempo**: 1.5 horas

**Crear**: `apps/mobile/src/screens/RegistroObservacionScreen.tsx`

**Features**:
- Mostrar jaula + animales
- Seleccionar tipo observación
- Ingresar detalles
- Tomar foto (optional)
- Guardar offline
- Sync cuando hay internet

**Estimado**: 1,200 tokens

---

#### TAREA 3.7: Sincronización Offline (Mobile)
**Herramienta**: Claude Code  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Crear**: `apps/mobile/src/lib/sync.ts`

```typescript
export async function syncPendingObservaciones() {
  const pending = await AsyncStorage.getItem("pending_observaciones")
  const observaciones = JSON.parse(pending || "[]")
  
  for (const obs of observaciones) {
    try {
      await api.post("/observaciones", obs)
      // Remover del pending
    } catch (error) {
      // Reintentar después
    }
  }
}
```

**Estimado**: 1,000 tokens

---

### 3.3 Resumen Tokens Fase 3

| Tarea | Tokens | Total |
|-------|--------|-------|
| 3.1 - Endpoints observaciones | 900 | 900 |
| 3.2 - Alertas engine (Claude Code) | 1,000 | 1,900 |
| 3.3 - Componentes web | 1,000 | 2,900 |
| 3.4 - Setup mobile | 400 | 3,300 |
| 3.5 - Screen scan QR (Composer) | 1,500 | 4,800 |
| 3.6 - Screen registro observación (Composer) | 1,200 | 6,000 |
| 3.7 - Sync offline (Claude Code) | 1,000 | 7,000 |
| **TOTAL FASE 3** | | **~7,000 tokens** |

---

## FASE 4: PESOS + MEDICINA (Semanas 8-9)

### 4.1 Objetivo
Registrar pesos, inventario medicina flexible, entrada/salida medicina

### 4.2 Tareas

#### TAREA 4.1: Endpoints Pesos
**Herramienta**: Cursor Composer  
**Tokens**: ~700  
**Tiempo**: 1 hora

**Endpoints**:
- POST registrar peso
- GET historial pesos animal
- GET promedio pesos grupo
- GET proyección ganancia

**Estimado**: 700 tokens

---

#### TAREA 4.2: Endpoints Inventario (Flexible)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Crear**: `apps/web/src/app/api/granjas/[granjaId]/inventario/route.ts`

**Features**:
- POST crear item (medicina, alimento, herramientas)
- GET listar por tipo
- PUT editar
- Usar JSON para specs dinámicas

**Estimado**: 1,000 tokens

---

#### TAREA 4.3: Endpoints Movimientos Medicina
**Herramienta**: Cursor Composer  
**Tokens**: ~1,200  
**Tiempo**: 1.5 horas

**Crear**: `apps/web/src/app/api/granjas/[granjaId]/movimientos-inventario/route.ts`

**POST movimiento**:
- Validar tipo (ENTRADA, SALIDA, AJUSTE, DESCARTE)
- Actualizar Stock automáticamente
- Registrar en AuditLog
- Subir fotos a S3

**Lógica especial ENTRADA**:
```typescript
if (tipo === "ENTRADA") {
  // Actualizar stock
  await stock.update({
    cantidad_total_unidades: { increment: entrada.cantidad }
  })
  // Registrar entrada
  await movimiento.create({ ... })
}
```

**Estimado**: 1,200 tokens

---

#### TAREA 4.4: Endpoints Movimientos Salida Medicina
**Herramienta**: Cursor Composer  
**Tokens**: ~900  
**Tiempo**: 1 hora

**Especial**:
- SALIDA a animal + diagnóstico
- Validar stock disponible
- Actualizar Stock
- Registrar en Animal.medicinas[]

**Estimado**: 900 tokens

---

#### TAREA 4.5: Dashboard Medicina (Web)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Página**: `apps/web/src/app/(dashboard)/medicina/page.tsx`

**Features**:
- Tabla stock medicina
- Alertas (bajo, vencimiento)
- Registro entrada rápido
- Registro salida modal
- Historial movimientos

**Estimado**: 1,000 tokens

---

#### TAREA 4.6: Componente Stock Real-Time
**Herramienta**: Cursor Composer  
**Tokens**: ~600  
**Tiempo**: 1 hora

**Crear**: `apps/web/src/features/inventory/components/StockCard.tsx`

**Muestra**:
- Stock actual
- % vs mínimo
- % vs máximo
- Alerta visual

**Estimado**: 600 tokens

---

### 4.3 Resumen Tokens Fase 4

| Tarea | Tokens | Total |
|-------|--------|-------|
| 4.1 - Endpoints pesos | 700 | 700 |
| 4.2 - Endpoints inventario | 1,000 | 1,700 |
| 4.3 - Movimientos entrada | 1,200 | 2,900 |
| 4.4 - Movimientos salida | 900 | 3,800 |
| 4.5 - Dashboard medicina | 1,000 | 4,800 |
| 4.6 - Stock card component | 600 | 5,400 |
| **TOTAL FASE 4** | | **~5,400 tokens** |

---

## FASE 5: ALIMENTO + STOCK (Semanas 10-11)

### 5.1 Objetivo
Entrada de 400 bolsas automáticamente, consumo por bolsa, proyecciones

### 5.2 Tareas

#### TAREA 5.1: Modelo BolsaInventario
**Herramienta**: Cursor Composer  
**Tokens**: ~600  
**Tiempo**: 1 hora

**Endpoint POST entrada alimento** con lógica especial:

```typescript
if (tipo === "ENTRADA" && es_alimento_bolsa) {
  // Crear N bolsas automáticamente
  const numero_bolsas = entrada.numero_bolsas // ej: 400
  const bolsas_crear = []
  
  for (let i = 1; i <= numero_bolsas; i++) {
    bolsas_crear.push({
      numero_bolsa: `BAL_${codigo}_${String(i).padStart(3, '0')}`,
      codigo_qr: generateQR(),
      peso_declarado: peso_por_bolsa,
      // ... resto
    })
  }
  
  await prisma.bolsaInventario.createMany({ data: bolsas_crear })
}
```

**Estimado**: 600 tokens

---

#### TAREA 5.2: Endpoint Consumo Alimento
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Endpoint**: `POST /api/.../consumo-alimento`

**Lógica**:
- Seleccionar bolsa
- Reducir peso_actual
- Registrar en consumos[]
- Actualizar Stock
- Calcular consumo promedio
- Proyectar días restantes

**Estimado**: 1,000 tokens

---

#### TAREA 5.3: Endpoints Alerta Stock
**Herramienta**: Cursor Composer  
**Tokens**: ~700  
**Tiempo**: 1 hora

**Endpoints**:
- GET /api/.../stock/alertas
- GET /api/.../stock/:inventarioId/proyeccion

**Calcula**:
- Consumo diario promedio (últimos 30 días)
- Días estimados de stock
- Fecha de próxima reorden
- Cantidad sugerida reorden

**Estimado**: 700 tokens

---

#### TAREA 5.4: Dashboard Alimento (Web)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,200  
**Tiempo**: 1.5 horas

**Página**: `apps/web/src/app/(dashboard)/almacen/page.tsx`

**Tabs**:
- Stock actual
- Bolsas activas
- Consumo diario
- Proyecciones
- Historial movimientos

**Estimado**: 1,200 tokens

---

#### TAREA 5.5: Screen Registrar Consumo (Mobile)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,200  
**Tiempo**: 1.5 horas

**Crear**: `apps/mobile/src/screens/RegistroConsumoScreen.tsx`

**Features**:
- Scan QR jaula
- Mostrar bolsas disponibles
- Ingresar kg consumidos
- Validar antes enviar
- Guardar offline
- Sync cuando hay conexión

**Estimado**: 1,200 tokens

---

#### TAREA 5.6: Lógica Alertas Consumo/Stock
**Herramienta**: Claude Code  
**Tokens**: ~800  
**Tiempo**: 1 hora

**Crear**: `apps/web/src/lib/alertas-alimento.ts`

```typescript
export async function verificarAlertasAlimento(stock_id) {
  const stock = await getStock(stock_id)
  
  // Alerta stock bajo
  if (stock.dias_estimados < 3) {
    await crearAlerta({
      tipo: "STOCK_BAJO",
      inventario_id: stock.inventario_id,
      severidad: "ALTA"
    })
  }
  
  // Alerta consumo anómalo
  const consumo_hoy = await getConsumoHoy(stock.inventario_id)
  if (consumo_hoy > stock.consumo_diario_promedio * 1.5) {
    await crearAlerta({
      tipo: "CONSUMO_ANOMALO",
      severidad: "MEDIA"
    })
  }
}
```

**Estimado**: 800 tokens

---

### 5.3 Resumen Tokens Fase 5

| Tarea | Tokens | Total |
|-------|--------|-------|
| 5.1 - Modelo bolsa + entrada automática | 600 | 600 |
| 5.2 - Endpoint consumo | 1,000 | 1,600 |
| 5.3 - Alertas stock | 700 | 2,300 |
| 5.4 - Dashboard almacén | 1,200 | 3,500 |
| 5.5 - Screen consumo mobile | 1,200 | 4,700 |
| 5.6 - Alertas alimento (Claude Code) | 800 | 5,500 |
| **TOTAL FASE 5** | | **~5,500 tokens** |

---

## FASE 6: ALERTAS (Semana 12)

### 6.1 Objetivo
Sistema de alertas automáticas, notificaciones, dashboard alertas

### 6.2 Tareas

#### TAREA 6.1: Endpoints Alertas
**Herramienta**: Cursor Composer  
**Tokens**: ~600  
**Tiempo**: 1 hora

**Endpoints**:
- GET /api/.../alertas
- GET /api/.../alertas/:id
- PATCH /api/.../alertas/:id/leer
- POST /api/.../alertas/:id/accion

**Estimado**: 600 tokens

---

#### TAREA 6.2: Job Queue Alertas (Bull)
**Herramienta**: Claude Code  
**Tokens**: ~800  
**Tiempo**: 1 hora

**Crear**: `apps/web/src/lib/jobs/alertas-job.ts`

```typescript
const alertasQueue = new Queue('alertas', {
  connection: redis
})

alertasQueue.process(async (job) => {
  const { tipo, granja_id, ...datos } = job.data
  
  switch(tipo) {
    case 'MORTALIDAD':
      await verificarMortalidad(granja_id, datos)
      break
    case 'STOCK_BAJO':
      await verificarStock(granja_id, datos)
      break
    // ... más casos
  }
})
```

**Corre cada 1 hora**

**Estimado**: 800 tokens

---

#### TAREA 6.3: Notificaciones Push (Mobile)
**Herramienta**: Cursor Composer  
**Tokens**: ~600  
**Tiempo**: 1 hora

**Usar**: expo-notifications

**Setup**:
```bash
npm install expo-notifications
```

**Recibir alertas en app cuando hay cambios**

**Estimado**: 600 tokens

---

#### TAREA 6.4: Dashboard Alertas (Web)
**Herramienta**: Cursor Composer  
**Tokens**: ~700  
**Tiempo**: 1 hora

**Página**: `apps/web/src/app/(dashboard)/alertas/page.tsx`

**Features**:
- Tabla alertas (no leídas primero)
- Filtrar por severidad
- Marcar leída
- Registrar acción tomada
- Historial

**Estimado**: 700 tokens

---

#### TAREA 6.5: Screen Alertas (Mobile)
**Herramienta**: Cursor Composer  
**Tokens**: ~500  
**Tiempo**: 1 hora

**Crear**: `apps/mobile/src/screens/AlertasScreen.tsx`

**Features**:
- Lista de alertas
- Badge con # no leídas
- Ver detalles
- Marcar leída

**Estimado**: 500 tokens

---

### 6.3 Resumen Tokens Fase 6

| Tarea | Tokens | Total |
|-------|--------|-------|
| 6.1 - Endpoints alertas | 600 | 600 |
| 6.2 - Job queue alertas (Claude Code) | 800 | 1,400 |
| 6.3 - Notificaciones push | 600 | 2,000 |
| 6.4 - Dashboard alertas web | 700 | 2,700 |
| 6.5 - Screen alertas mobile | 500 | 3,200 |
| **TOTAL FASE 6** | | **~3,200 tokens** |

---

## FASE 7: REPORTES (Semana 13-14)

### 7.1 Objetivo
Reportes de mortalidad, consumo, pesos, conversión alimento, exportar

### 7.2 Tareas

#### TAREA 7.1: Endpoints Reportes
**Herramienta**: Cursor Composer  
**Tokens**: ~1,200  
**Tiempo**: 2 horas

**Endpoints**:
- GET /api/.../reportes/mortalidad
- GET /api/.../reportes/consumo
- GET /api/.../reportes/pesos
- GET /api/.../reportes/conversion
- GET /api/.../reportes/inventario/:tipo

**Incluye**:
- Filtros por fecha, sección, período
- Cálculos agregados
- Respuesta en formato tabla + gráfico

**Estimado**: 1,200 tokens

---

#### TAREA 7.2: Página Reportes (Web)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 1.5 horas

**Página**: `apps/web/src/app/(dashboard)/reportes/page.tsx`

**Features**:
- Tabs por tipo reporte
- Filtros (fecha, período)
- Tabla de datos
- Gráficos (Recharts)
- Botón exportar

**Estimado**: 1,000 tokens

---

#### TAREA 7.3: Exportar PDF/Excel
**Herramienta**: Cursor Composer  
**Tokens**: ~700  
**Tiempo**: 1 hora

**Librerías**:
- jsPDF (PDF)
- xlsx (Excel)

**Endpoint**: `GET /api/.../reportes/export/:tipo`

**Genera file y retorna descarga**

**Estimado**: 700 tokens

---

### 7.3 Resumen Tokens Fase 7

| Tarea | Tokens | Total |
|-------|--------|-------|
| 7.1 - Endpoints reportes | 1,200 | 1,200 |
| 7.2 - Página reportes web | 1,000 | 2,200 |
| 7.3 - Exportar PDF/Excel | 700 | 2,900 |
| **TOTAL FASE 7** | | **~2,900 tokens** |

---

## FASE 8: NAVEGACIÓN + POLISH (Semana 15)

### 8.1 Objetivo
Mejorar UX, agregar más features menores, pulir

### 8.1 Tareas

#### TAREA 8.1: Navegación y Layout (Web)
**Herramienta**: Cursor Composer  
**Tokens**: ~800  
**Tiempo**: 1 hora

**Crear**:
- Sidebar/menu principal
- Breadcrumbs
- Footer
- Responsive design

**Estimado**: 800 tokens

---

#### TAREA 8.2: Navegación (Mobile)
**Herramienta**: Cursor Composer  
**Tokens**: ~600  
**Tiempo**: 1 hora

**Usar React Navigation**:
- Bottom tab navigator
- Stack navigator
- Drawer (menú)

**Estimado**: 600 tokens

---

#### TAREA 8.3: Usuarios e invitaciones (pulido post-MVP inmediato)
**Herramienta**: Cursor Composer  
**Tokens**: ~600  
**Tiempo**: 1 hora

**Nota**: El **CRUD de miembros y roles** debe estar **listo en Fase 0 (tareas 0.8–0.9)**. Aquí solo:
- Flujo de **invitación por email** (magic link / token)
- **Recuperación de contraseña** si no se completó en Fase 0
- Ajustes UX en `/usuarios` (filtros, búsqueda)

**Estimado**: 600 tokens

---

#### TAREA 8.4: Configuración Granja
**Herramienta**: Cursor Composer  
**Tokens**: ~600  
**Tiempo**: 1 hora

**Página**: `apps/web/src/app/(dashboard)/configuracion/page.tsx`

**Features**:
- Editar módulos activos
- Editar parámetros (días, pesos, etc.)
- Cambiar suscripción

**Estimado**: 600 tokens

---

### 8.2 Resumen Tokens Fase 8

| Tarea | Tokens | Total |
|-------|--------|-------|
| 8.1 - Navegación web | 800 | 800 |
| 8.2 - Navegación mobile | 600 | 1,400 |
| 8.3 - Invitaciones + polish usuarios | 600 | 2,000 |
| 8.4 - Configuración granja | 600 | 2,600 |
| **TOTAL FASE 8** | | **~2,600 tokens** |

---

## FASE 9: TESTING (Semana 16)

### 9.1 Objetivo
Unit tests, integration tests, E2E tests

### 9.1 Tareas

#### TAREA 9.1: Setup Testing
**Herramienta**: Cursor  
**Tokens**: ~300  
**Tiempo**: 30 min

**Install**:
```bash
npm install -D jest @testing-library/react @testing-library/jest-dom
npm install -D cypress
```

**Estimado**: 300 tokens

---

#### TAREA 9.2: Tests Endpoints API (Jest)
**Herramienta**: Cursor Composer  
**Tokens**: ~1,000  
**Tiempo**: 2 horas

**Crear**: `apps/web/src/app/api/__tests__/`

**Tests**:
- POST crear ambiente
- GET listar animales
- PUT editar jaula
- Validación multi-tenant

**Template** para reutilizar

**Estimado**: 1,000 tokens

---

#### TAREA 9.3: Tests Componentes (React Testing Library)
**Herramienta**: Cursor Composer  
**Tokens**: ~700  
**Tiempo**: 1.5 horas

**Tests**:
- MapaGalpon renders correctamente
- FormularioObservacion envía datos
- StockCard muestra alertas

**Estimado**: 700 tokens

---

#### TAREA 9.4: Tests E2E (Cypress)
**Herramienta**: Cursor Composer  
**Tokens**: ~600  
**Tiempo**: 1.5 horas

**Flujos**:
- Login → Dashboard
- Crear granja → Ver galpones
- Registrar observación → Ver alerta

**Estimado**: 600 tokens

---

### 9.2 Resumen Tokens Fase 9

| Tarea | Tokens | Total |
|-------|--------|-------|
| 9.1 - Setup testing | 300 | 300 |
| 9.2 - Tests API | 1,000 | 1,300 |
| 9.3 - Tests componentes | 700 | 2,000 |
| 9.4 - Tests E2E | 600 | 2,600 |
| **TOTAL FASE 9** | | **~2,600 tokens** |

---

## FASE 10: DEPLOY + DOCUMENTACIÓN (Semana 17)

### 10.1 Objetivo
Deployar a producción, documentación final

### 10.1 Tareas

#### TAREA 10.1: Configurar Variables Producción
**Herramienta**: Cursor  
**Tokens**: ~200  
**Tiempo**: 30 min

**Archivos**:
- `.env.production`
- `next.config.js`
- Build optimizations

**Estimado**: 200 tokens

---

#### TAREA 10.2: Deploy en Railway
**Herramienta**: Cursor + CLI  
**Tokens**: ~300  
**Tiempo**: 1 hora

**Pasos**:
1. Crear proyecto Railway
2. Conectar repo GitHub
3. Configurar variables
4. Deploy automático

**Estimado**: 300 tokens

---

#### TAREA 10.3: Deploy Mobile en EAS
**Herramienta**: Cursor  
**Tokens**: ~400  
**Tiempo**: 1 hora

**Pasos**:
1. Build con EAS (Expo)
2. Generar APK/IPA
3. Subir a stores (futuro)

**Estimado**: 400 tokens

---

#### TAREA 10.4: Documentación Final
**Herramienta**: Cursor  
**Tokens**: ~300  
**Tiempo**: 1 hora

**Documentos**:
- README.md (setup local)
- ARQUITECTURA.md (decisiones)
- API.md (endpoints)
- USER_GUIDE.md (cómo usar)

**Estimado**: 300 tokens

---

### 10.2 Resumen Tokens Fase 10

| Tarea | Tokens | Total |
|-------|--------|-------|
| 10.1 - Config producción | 200 | 200 |
| 10.2 - Deploy Railway | 300 | 500 |
| 10.3 - Deploy mobile | 400 | 900 |
| 10.4 - Documentación | 300 | 1,200 |
| **TOTAL FASE 10** | | **~1,200 tokens** |

---

## 4. CHECKLIST POR FASE

### FASE 0: Setup Inicial ✓
- [ ] Repo creado con estructura
- [ ] Docker Compose corriendo (PostgreSQL + Redis)
- [ ] Next.js corriendo en puerto 3000
- [ ] Prisma schema generado **incl. Usuario + GranjaMiembro + RolGranja**
- [ ] Primer endpoint (/api/health) funciona
- [ ] Autenticación: login + sesión + `GET/PATCH /api/auth/me` + granja activa
- [ ] CRUD miembros `/api/granjas/:id/usuarios` + página web `/usuarios` (ADMIN_GRANJA)
- [ ] Middleware multi-tenant + rutas `/api/admin/*` para SuperAdmin
- [ ] App mobile: selector de granja si hay varias membresías

### FASE 1: Infraestructura ✓
- [ ] CRUD Ambientes completamente funcional
- [ ] CRUD Galpones con generación automática de jaulas
- [ ] Matriz visualiza correctamente (filas × columnas)
- [ ] Códigos QR generados para cada jaula
- [ ] Mapa interactivo en web
- [ ] Dashboard infraestructura completo
- [ ] Todos los endpoints testeados

### FASE 2: Animales ✓
- [ ] CRUD Animales funcional
- [ ] Asignación a jaulas
- [ ] Historial de ubicación registrando correctamente
- [ ] Búsqueda por numero_oreja
- [ ] Trazabilidad completa visible
- [ ] Componentes UI funcionales
- [ ] Página animales completa

### FASE 3: Observaciones ✓
- [ ] POST observación registrando correctamente
- [ ] Alertas generadas automáticamente
- [ ] App mobile con QR scanning
- [ ] Screen registro observación
- [ ] Fotos subiendo a S3
- [ ] Sincronización offline funcionando
- [ ] Notificaciones push llegando

### FASE 4: Pesos + Medicina ✓
- [ ] Endpoint pesos registrando
- [ ] Inventario medicina flexible creado
- [ ] Movimientos entrada medicina
- [ ] Movimientos salida medicina con diagnóstico
- [ ] Stock actualizando automáticamente
- [ ] Dashboard medicina completo
- [ ] Stock card mostrando alertas

### FASE 5: Alimento + Stock ✓
- [ ] Entrada de 400 bolsas crea 400 BolsaInventario automáticamente
- [ ] Cada bolsa tiene ID único + QR
- [ ] Consumo por bolsa reduciendo peso_actual
- [ ] Consumo promedio calculando correctamente
- [ ] Días estimados proyectando
- [ ] Alertas stock bajo funcionando
- [ ] Screen consumo mobile completo

### FASE 6: Alertas ✓
- [ ] Endpoints alertas CRUD funcionales
- [ ] Job queue corriendo cada hora
- [ ] Alertas mortalidad generándose
- [ ] Alertas stock bajo generándose
- [ ] Notificaciones push llegando
- [ ] Dashboard alertas visible
- [ ] Screen alertas mobile funciona

### FASE 7: Reportes ✓
- [ ] Endpoint reporte mortalidad
- [ ] Endpoint reporte consumo
- [ ] Endpoint reporte pesos
- [ ] Endpoint reporte conversión
- [ ] Página reportes con gráficos
- [ ] Exportar PDF funciona
- [ ] Exportar Excel funciona

### FASE 8: Navegación + Polish ✓
- [ ] Sidebar + navegación web funciona
- [ ] Bottom tabs mobile funciona
- [ ] Invitaciones email + recuperación contraseña (si pendiente)
- [ ] Configuración granja funciona
- [ ] Responsive design OK
- [ ] Colores y estilos coherentes

### FASE 9: Testing ✓
- [ ] Tests API cobertura > 80%
- [ ] Tests componentes cobertura > 70%
- [ ] Tests E2E flujos principales
- [ ] Todo pasa green

### FASE 10: Deploy ✓
- [ ] Web deploying en Railway
- [ ] Variables producción configuradas
- [ ] BD producción migrada
- [ ] Mobile build generado
- [ ] Documentación completa
- [ ] README con instrucciones

---

## 5. COMANDOS Y SCRIPTS REUTILIZABLES

### 5.1 Setup Inicial

```bash
# Clone repo
git clone https://github.com/tusuario/saas-porcino.git
cd saas-porcino

# Setup BD
docker-compose up -d

# Setup web
cd apps/web
npm install
cp .env.example .env.local
npx prisma migrate dev
npm run dev

# Setup mobile
cd ../mobile
npm install
npm start

# Verificar todo
curl http://localhost:3000/api/health
```

### 5.2 Desarrollo Diario

```bash
# Watch DB changes
npx prisma studio

# Generar migration
npx prisma migrate dev --name <nombre>

# Rollback migration
npx prisma migrate resolve --rolled-back <nombre>

# Seed BD (opcional)
npx prisma db seed

# Tests
npm run test
npm run test:watch
npm run test:coverage

# Lint + format
npm run lint
npm run format

# Build production
npm run build
npm run start
```

### 5.3 Deploy

```bash
# Push a GitHub
git add .
git commit -m "Feature: ..."
git push origin main

# Railway se auto-deploya
# Verificar en https://railway.app

# Mobile build
cd apps/mobile
eas build --platform all
```

### 5.4 Template Endpoint (Copy-Paste)

```typescript
// apps/web/src/app/api/granjas/[granjaId]/[resource]/route.ts

import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { assertTenantAccess } from "@/lib/auth-tenant"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

// Validación
const CreateSchema = z.object({
  name: z.string(),
  // ... resto de fields
})
export async function GET(
  req: NextRequest,
  { params }: { params: { granjaId: string } }
) {
  const session = await auth()
  if (!session) return new NextResponse("Unauthorized", { status: 401 })

  const denied = assertTenantAccess(session, params.granjaId)
  if (denied) return denied

  const items = await prisma.resource.findMany({
    where: { granja_id: params.granjaId }
  })

  return NextResponse.json(items)
}

// POST - Crear
export async function POST(
  req: NextRequest,
  { params }: { params: { granjaId: string } }
) {
  const session = await auth()
  if (!session) return new NextResponse("Unauthorized", { status: 401 })

  const denied = assertTenantAccess(session, params.granjaId)
  if (denied) return denied

  const body = await req.json()
  const data = CreateSchema.parse(body)

  const item = await prisma.resource.create({
    data: {
      ...data,
      granja_id: params.granjaId
    }
  })

  // Auditoría
  await prisma.auditLog.create({
    data: {
      granja_id: params.granjaId,
      entidad: "Resource",
      entidad_id: item.id,
      accion: "crear",
      usuario_id: session.user.id,
      descripcion: `Created resource: ${item.name}`
    }
  })

  return NextResponse.json(item, { status: 201 })
}
```

**Implementar** `assertTenantAccess` una sola vez: comprueba `active_granja_id === granjaId` y membresía activa (`GranjaMiembro`). Opcionalmente mezcla con **chequeo de `RolGranja`** por verbo/recurso (PRD §2.8).

```typescript
// apps/web/src/lib/auth-tenant.ts (ejemplo mínimo)
import { Session } from "next-auth"
import { NextResponse } from "next/server"

export function assertTenantAccess(session: Session, granjaId: string) {
  if (session.user.active_granja_id !== granjaId) {
    return new NextResponse("Forbidden", { status: 403 })
  }
  const ok = session.user.membresias?.some(
    (m) => m.granja_id === granjaId && m.activo
  )
  if (!ok) return new NextResponse("Forbidden", { status: 403 })
  return null
}
```

**Usar este template para todos los CRUD**. Cambiar solo:
- Nombre recurso
- Schema validación
- Lógica específica

---

## RESUMEN FINAL: TOKENS POR FASE

| Fase | Semanas | Tokens | Herramienta |
|------|---------|--------|------------|
| 0 | 1 | ~5,250 | Cursor + Claude (IAM + API auth) |
| 1 | 2 | 5,900 | Cursor Composer |
| 2 | 2 | 4,500 | Cursor Composer |
| 3 | 2 | 7,000 | Cursor Composer + Claude Code |
| 4 | 2 | 5,400 | Cursor Composer |
| 5 | 2 | 5,500 | Cursor Composer + Claude Code |
| 6 | 1 | 3,200 | Cursor Composer + Claude Code |
| 7 | 2 | 2,900 | Cursor Composer |
| 8 | 1 | ~2,600 | Cursor Composer |
| 9 | 1 | 2,600 | Cursor Composer |
| 10 | 1 | 1,200 | Cursor + CLI |
| **TOTAL** | **17** | **~46,250** | - |

---

## RECOMENDACIÓN FINAL

### Usa Cursor Composer Para:
- **70% del desarrollo** (CRUD, componentes, endpoints simples)
- **Económico**: ~500-2,000 tokens por tarea
- **Rápido**: entiende contexto del archivo

### Usa Claude Code Para:
- **20% del desarrollo** (arquitectura, alertas, sync, bugs complejos)
- **Necesario cuando**: múltiples archivos, refactoring, lógica compleja
- **No malgastes**: en tareas simples

### CLI + Terminal Para:
- **10% del desarrollo** (setup, deploy, comandos)
- **0 tokens**: Solo usar terminal

---

**Status**: 🟢 PLAN LISTO PARA EJECUTAR

Comienza con FASE 0, sigue orden estricto, reutiliza templates.

