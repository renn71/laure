# PRD FINAL COMPLETO
## SaaS INTEGRAL DE GESTIÓN DE GRANJAS PORCINAS

**Versión**: 1.1  
**Estado**: 🟢 READY FOR DEVELOPMENT  
**Última actualización**: Mayo 2026  
**Para**: Claude Code y equipo de implementación

---

## TABLA DE CONTENIDOS

1. [Visión y Objetivos](#1-visión-y-objetivos)
2. [Usuarios y Roles](#2-usuarios-y-roles)
3. [Arquitectura del Producto](#3-arquitectura-del-producto)
4. [Flujo de Datos Multi-Tenant](#4-flujo-de-datos-multi-tenant)
5. [Infraestructura Física](#5-infraestructura-física)
6. [Inventario Flexible](#6-inventario-flexible)
7. [Flujos Operativos Críticos](#7-flujos-operativos-críticos)
8. [Schema Prisma Completo](#8-schema-prisma-completo)
9. [API Endpoints](#9-api-endpoints)
10. [Dashboard y Reportes](#10-dashboard-y-reportes)
11. [Stack Tecnológico](#11-stack-tecnológico)
12. [Roadmap de Desarrollo](#12-roadmap-de-desarrollo)
13. [Criterios de Éxito](#13-criterios-de-éxito)

---

## 1. VISIÓN Y OBJETIVOS

### Objetivo General
Crear una plataforma SaaS integral para **gestión completa de granjas porcinas** con trazabilidad a nivel de infraestructura física (galpones, jaulas/corrales) e individual (animales), inventario flexible (medicina, alimento, herramientas) y análisis automático.

### Problema Resuelto
- ❌ Registros en papel (se pierden datos)
- ❌ Falta de trazabilidad de animales
- ❌ Inventario desorganizado
- ❌ Alertas manuales (demora en respuesta)
- ❌ Imposible hacer análisis históricos

### Solución
- ✅ Sistema digital centralizado
- ✅ Trazabilidad completa de cada animal
- ✅ Inventario sistematizado (medicina, alimento, herramientas)
- ✅ Alertas automáticas en tiempo real
- ✅ Reportes y análisis históricos

### Modelo de Negocio
- **SaaS por suscripción**: $25-50/mes por granja
- **Usuarios ilimitados** por granja
- **Multi-tenant**: Datos completamente aislados
- **Módulos configurables**: Cada granja activa solo lo que usa

---

## 2. USUARIOS Y ROLES

### 2.1 SUPERADMIN (Plataforma Global)
**Acceso**: Crear granjas, configurar módulos, gestionar suscripciones

**Permisos**:
- Crear granja + usuario admin inicial
- Seleccionar módulos habilitados (Reproducción, Maternidad, Cría, Recría, Engorde, Cuarentena, etc.)
- Configurar parámetros estándar por granja
- Ver estadísticas globales
- Gestionar suscripciones/pagos
- Acceso a logs de auditoría

---

### 2.2 ADMIN DE GRANJA
**Acceso**: Gestión total de la granja

**Permisos**:
- Configurar infraestructura física (ambientes, galpones, jaulas/corrales)
- Crear/editar usuarios operativos
- Gestionar inventario (entrada/salida de medicinas, alimento, herramientas)
- Ver trazabilidad completa
- Configurar alertas
- Exportar reportes
- Auditoría

---

### 2.3 CUIDADOR/PORQUERO
**Acceso**: Registro diario de observaciones

**Permisos**:
- Registrar observaciones (muertes, enfermedad, comportamiento)
- Registrar pesos
- Registrar consumo de alimento
- Escanear código QR (jaula/corral)
- Ver alertas
- Sin acceso a: crear usuarios, ver reportes financieros, cambiar configuración

---

### 2.4 MÉDICO VETERINARIO
**Acceso**: Diagnóstico y tratamiento

**Permisos**:
- Registrar diagnóstico
- Registrar medicina/vacunas aplicadas
- Registrar seguimiento de enfermedad
- Ver historial médico completo
- Ver alertas críticas

---

### 2.5 GUARDIA/VIGILANCIA
**Acceso**: Turno nocturno

**Permisos**:
- Registrar eventos nocturnos
- Reportar problemas críticos
- Ver últimas observaciones

---

### 2.6 ENCARGADO ALMACÉN
**Acceso**: Gestión de inventario

**Permisos**:
- Registrar entrada de inventario
- Registrar salida de inventario
- Gestionar stock
- Ver alertas de stock
- Reportes de consumo

---

### 2.7 IAM MÍNIMO (listo para MVP)

**Objetivo**: Ningún flujo operativo depende de usuarios “a mano”; login, roles y pertenencia a granja están **modelados y expuestos por API** desde el inicio.

| Flujo | Descripción |
|-------|-------------|
| **Registro / alta** | SuperAdmin crea `Granja` + primer `ADMIN_GRANJA`. Admin de granja invita o crea el resto de miembros. |
| **Login** | Email + contraseña (hash seguro, p. ej. bcrypt/argon2). Sesión JWT o equivalente. |
| **Granja activa** | Usuario con varias membresías elige **granja activa** en sesión (web/mobile); todas las queries usan ese `granja_id`. |
| **Refresh** | Rotación de token o cookie de sesión según stack; documentar en implementación. |
| **Recuperación** | MVP: `POST /api/auth/forgot-password` + `POST /api/auth/reset-password` (token por email) — puede ser Fase 1 si se prioriza operación campo primero. |
| **Auditoría** | Toda acción sensible incluye `usuario_id` (y `granja_id` cuando aplique) en `AuditLog`. |

**Prohibido en MVP**: compartir la misma cuenta entre varias personas; cada operador tiene su usuario.

---

### 2.8 Matriz rápida rol → capacidades API (referencia)

| Rol tenant (`RolGranja`) | Usuarios | Infra | Animales | Obs. | Pesos | Inventario | Reportes |
|-------------------------|---------|-------|----------|------|-------|------------|----------|
| `ADMIN_GRANJA` | CRUD | CRUD | CRUD | sí | sí | sí | sí |
| `CUIDADOR` | — | lectura | lectura/registro campo | crear | crear | consumo campo | lectura limitada |
| `VETERINARIO` | — | lectura | lectura + medicina | sí | sí | salida medicina | lectura médica |
| `GUARDIA` | — | lectura | lectura | crear nocturno | opcional | — | — |
| `ALMACENERO` | — | lectura | lectura | — | — | entradas/salidas | consumo/stock |

`superadmin` (plataforma) no usa `granja_id` único en datos: opera `Granja`, suscripciones y métricas globales mediante rutas `/api/admin/...`.

---

## 3. ARQUITECTURA DEL PRODUCTO

### 3.1 Plataformas

**Web (Admin)** - Next.js 14+
- Dashboard gerencial
- Configuración infraestructura
- Gestión de usuarios
- Inventario y almacén
- Reportes y análisis
- Auditoría

**Mobile (Operativo)** - React Native + Expo
- Registro diario de observaciones
- Escaneo QR
- Registro de pesos
- Registro de consumo
- Alertas
- Sincronización offline

---

### 3.2 Estructura de Datos

```
GRANJA (Multi-tenant)
  ├─ INFRAESTRUCTURA FÍSICA
  │   ├─ Ambientes (Reproducción, Maternidad, Cría, Recría, Engorde, etc.)
  │   ├─ Galpones (1+ por ambiente)
  │   └─ Jaulas/Corrales (Matriz: filas × columnas)
  │
  ├─ ANIMALES
  │   ├─ Madres
  │   ├─ Verracos
  │   └─ Lechones (con trazabilidad completa de ubicación)
  │
  ├─ OBSERVACIONES DIARIAS
  │   └─ Por jaula/corral (muertes, enfermedad, comportamiento)
  │
  ├─ PESOS
  │   └─ Histórico individual por animal
  │
  ├─ INVENTARIO (Flexible)
  │   ├─ Medicinas
  │   ├─ Alimento (con bolsas individuales)
  │   └─ Herramientas (y lo que agregue)
  │
  └─ ALERTAS Y REPORTES
```

---

## 4. FLUJO DE DATOS MULTI-TENANT

### 4.1 Aislamiento garantizado

**Cada endpoint debe validar**:
```typescript
1. Usuario autenticado
2. Membresía activa en granja_id solicitada (modelo GranjaMiembro + granja activa en sesión)
3. Datos retornados filtrados por granja_id
4. NO hay cross-contamination entre granjas
5. Rutas de plataforma (/api/admin) solo nivel_plataforma === "superadmin"
```

**Implementación**:
- Middleware de autenticación (JWT)
- Middleware de validación de granja
- Cada query incluye: `WHERE granja_id = :granjaId`
- AuditLog de acceso

### 4.2 SuperAdmin y multi-granja (reglas claras)

1. **`Usuario`** es **global** (un email = una identidad). El rol **por granja** vive en **`GranjaMiembro`** (`rol` + `granja_id`).
2. **`superadmin`**: campo `nivel_plataforma = "superadmin"` en `Usuario`. **No** requiere `GranjaMiembro` para existir. Accede solo a rutas bajo **`/api/admin/*`** y flujos de creación de granja / suscripción.
3. **Usuario operativo** (cuidador, admin, etc.): tiene uno o más `GranjaMiembro`. Para peticiones **`/api/granjas/:granjaId/...`**:
   - Debe existir membresía **activa** `(usuario_id, granja_id)`.
   - El `granjaId` de la URL debe coincidir con la **granja activa** de la sesión (o única membresía).
4. **Cross-tenant**: si no hay membresía o `granjaId` ≠ activo → **403**. SuperAdmin **no** lee datos de animales/inventario de una granja sin pasar por una política explícita (auditoría / soporte) — en MVP, SuperAdmin solo provisiona granjas y admins; no “navega” datos productivos salvo decisión explícita posterior.

### 4.3 Sesión y middleware (contrato)

- Claims mínimos del token/sesión: `sub` (usuario), `active_granja_id` (nullable si solo superadmin), `roles[]` o resolución desde BD en edge.
- Middleware de tenant: después de auth, **`active_granja_id` obligatorio** para rutas `/api/granjas/:granjaId/*`; para `/api/admin/*` solo `superadmin`.

---

## 5. INFRAESTRUCTURA FÍSICA

### 5.1 Jerarquía

```
GRANJA
  └─ AMBIENTE (Reproducción, Maternidad, Cría, Recría, Engorde)
      └─ GALPÓN (Nave física, 1+ por ambiente)
          └─ JAULA/CORRAL (Unidad de alojamiento)
              └─ ANIMAL(ES) (Madres con lechones, o lotes)
```

### 5.2 Mapa Físico

**Cada galpón es una MATRIZ**:
- Filas × Columnas (ej: 4 filas × 5 columnas = 20 jaulas)
- Sistema genera jaulas automáticamente
- Cada jaula tiene ID único: `JAULA_MAT_001`
- Cada jaula tiene código QR único

**Visualización en web**:
- Mapa interactivo clickeable
- Ver quién está en cada jaula
- Estado visual (✓OK, ⚠Alerta, ❌Problema)

**Visualización en mobile**:
- Scan QR → muestra jaula y ocupantes instantáneamente
- O seleccionar por fila/columna

---

## 6. INVENTARIO FLEXIBLE

### 6.1 Sistema Generalizado

**SIN catálogo fijo**. Tres tipos principales:

#### MEDICINA
- Items: Amoxicilina, Vacunas, Desparasitantes, etc.
- Unidad: DOSIS, ML, UNIDAD
- Entrada: Por cantidad de dosis/ml
- Salida: A animales individuales o lotes con diagnóstico
- Alertas: Vencimiento, stock bajo

#### ALIMENTO
- Items: Iniciador, Cría, Recría, Engorde
- Unidad: BOLSA (cada bolsa es 50kg típicamente)
- Entrada: 400 bolsas → Sistema crea 400 registros automáticamente
- Bolsa individual: ID único, QR, historial de consumo
- Salida: Por kg a jaula/corral
- Alertas: Stock bajo, próxima bolsa, vencimiento

#### HERRAMIENTAS (Y lo que agregue)
- Items: Palas, Carretillas, Jaulas, etc.
- Unidad: UNIDAD
- Entrada: Cantidad
- Salida: Registrar uso o traspaso
- Alertas: Stock bajo

### 6.2 Movimientos de Inventario

**Cada movimiento registra**:
- Tipo: ENTRADA, SALIDA, AJUSTE, TRANSFERENCIA, DESCARTE
- Detalles completos (JSON flexible)
- Usuario responsable
- Fecha/hora
- Documento soporte (foto, factura)
- Auditoría automática

### 6.3 Stock Real-Time

**Sistema calcula automáticamente**:
- Cantidad total de unidades
- Cantidad total en kg (si aplica)
- Consumo diario promedio
- Días estimados de stock
- Fecha de próxima reorden
- Alertas

---

## 7. FLUJOS OPERATIVOS CRÍTICOS

### Flujo 1: Admin Configura Infraestructura

```
1. Admin: "Crear Ambiente"
   - Nombre: "Maternidad"
   - Selecciona módulos activos

2. Admin: "Crear Galpón"
   - Nombre: "Maternidad Sector A"
   - Layout: Matriz 4 filas × 5 columnas

3. Sistema automáticamente:
   - Crea 20 jaulas
   - Genera IDs: JAULA_MAT_001...JAULA_MAT_020
   - Genera códigos QR únicos
   - Asigna ubicación matriz (Fila 1 Col 1, etc.)

4. Admin imprime QRs y los pega en jaulas físicas
```

### Flujo 2: Entrada de 400 Bolsas de Alimento

```
1. Encargado Almacén: "Registrar Entrada"
   - Tipo: ALIMENTO
   - Item: "Iniciador Lechones"
   - Número de bolsas: 400
   - Peso por bolsa: 50 kg
   - Peso total: 20,000 kg
   - Lote: LOTE123
   - Vencimiento: 2025-09-15
   - Proveedor: "Proveedor X"
   - Factura: "FAC-001"

2. Sistema:
   - Crea 400 registros BolsaInventario automáticamente
   - IDs: BAL_INIC_LECH_001...BAL_INIC_LECH_400
   - Cada uno: peso 50kg, lote, vencimiento, QR único
   - Actualiza Inventario.stock_total_unidades = 400
   - Actualiza Inventario.stock_kg_total = 20,000
   - Crea MovimientoInventario con detalles
   - Registra en AuditLog
   - Confirmación: "✓ 400 bolsas de 50kg registradas"
```

### Flujo 3: Cuidador Registra Observación

```
1. Cuidador abre app
   - Selecciona: "Registrar Observación"

2. Escanea código QR en jaula
   - O selecciona por Fila/Columna

3. Sistema muestra:
   - Jaula: JAULA_MAT_001 (Fila 1, Columna 1)
   - Madre: #045
   - Lechones: 11/12 (1 muerto día anterior)
   - Última observación: [fecha, hora]

4. Cuidador:
   - Selecciona tipo: "Muerte" / "Enfermedad" / "Comportamiento" / "Consumo bajo"
   - Completa detalles
   - Adjunta foto (opcional)

5. Sistema:
   - Registra observacion
   - Genera alertas si aplica:
     - Si >1 muerte hoy en esta jaula → ALERTA MORTALIDAD
     - Si consumo bajo → ALERTA CONSUMO
     - Si enfermedad visible → ALERTA ENFERMEDAD
   - Sincroniza (o guarda offline si sin internet)
   - Notifica a admin
```

### Flujo 4: Cuidador Registra Consumo de Alimento

```
1. Cuidador: "Registrar Consumo"

2. Escanea QR jaula: CORRAL_CRIA_001

3. Sistema muestra:
   - Jaula: CORRAL_CRIA_001
   - Ambiente: Cría
   - Animales: 23 lechones
   - Tipo alimento disponible: "Iniciador Lechones"

4. Sistema muestra bolsas disponibles:
   - BAL_001: 50 kg (nueva)
   - BAL_002: 50 kg (nueva)
   - BAL_003: 22 kg (abierta, 56% consumida)

5. Cuidador:
   - Selecciona: BAL_001
   - Entra: "22 kg consumidos"
   - Observación: "Lechones comieron bien"

6. Sistema:
   - Crea MovimientoInventario (SALIDA)
   - Actualiza BolsaInventario.peso_actual: 50kg → 28kg
   - Registra en consumos histórico
   - Actualiza Stock.consumo_diario_promedio
   - Calcula: "Estimado 18.5 días de stock"
   - Alerta si < 3 días: "REORDEN PRONTO"
   - Alerta si consumo anómalo (>150% promedio)
   - Registra en AuditLog
   - Sincroniza con backend
```

### Flujo 5: Vet Aplica Medicina

```
1. Veterinario: "Aplicar Medicina"

2. Selecciona:
   - Item: "Amoxicilina"
   - Animal: #045 (Madre)
   - Cantidad: 10 ml
   - Vía: Inyección
   - Diagnóstico: "Mastitis"
   - Días de tratamiento: 5

3. Sistema:
   - Crea MovimientoInventario (SALIDA)
   - Descuenta del stock: -10 ml
   - Registra en historial médico Animal #045
   - Genera alerta de seguimiento (5 días)
   - Registra en AuditLog
```

### Flujo 6: Admin ve Alertas y Actúa

```
Dashboard Admin:
┌─ ALERTAS ──────────────────┐
│ 🔴 CRÍTICO:                │
│ • 2 muertes en JAULA_MAT_001
│ • Consumo bajo CORRAL_CRIA_001
│ • Stock Engorde < 3 días   │
│                             │
│ 🟡 ATENCIÓN:               │
│ • Amoxicilina vence 2025-07-20
│ • Madre #045 bajo control │
└─────────────────────────────┘

Admin:
- Click en "2 muertes" → Ve detalles
- Llama veterinario
- Registra acción tomada
```

---

## 8. SCHEMA PRISMA COMPLETO

### 8.1 Enums

```prisma
enum TipoInventario {
  MEDICINA
  ALIMENTO
  HERRAMIENTAS
  EQUIPOS
  DESINFECTANTES
  VITAMINAS
  OTROS
}

enum UnidadInventario {
  DOSIS
  ML
  BOLSA
  KG
  UNIDAD
  LITRO
  OTRO
}

enum TipoMovimiento {
  ENTRADA
  SALIDA
  AJUSTE
  TRANSFERENCIA
  DESCARTE
}

enum ModuloGranja {
  REPRODUCCION
  CUARENTENA
  MATERNIDAD
  CRIA
  RECRIA
  ENGORDE
  ALMACEN
  MEDICINA
}

/** Rol efectivo dentro de una granja (tenant). Ver §2.8 */
enum RolGranja {
  ADMIN_GRANJA
  CUIDADOR
  VETERINARIO
  GUARDIA
  ALMACENERO
}
```

### 8.2 Entidades Principales

#### GRANJA

```prisma
model Granja {
  id String @id @default(cuid())
  
  // INFORMACIÓN BÁSICA
  nombre String
  pais String
  ciudad String
  direccion String
  capacidad_total Int
  
  // MÓDULOS HABILITADOS
  modulos_activos ModuloGranja[]
  
  // CONFIGURACIÓN ESTÁNDAR
  config Json                    // {
                                 //   maternidad_dias: 28,
                                 //   destete_edad_dias: 21,
                                 //   cria_dias: 28,
                                 //   recria_edad_salida: 120,
                                 //   engorde_dias: 40,
                                 //   peso_destete: 7,
                                 //   peso_venta: 120,
                                 //   ganancia_cria_g_dia: 250,
                                 //   ganancia_recria_g_dia: 450,
                                 //   ganancia_engorde_g_dia: 650
                                 // }
  
  // SUSCRIPCIÓN
  suscripcion Json               // {
                                 //   estado: "activa",
                                 //   plan: "profesional",
                                 //   fecha_inicio: date,
                                 //   fecha_proximo_pago: date
                                 // }
  
  // RELACIONES
  miembros GranjaMiembro[]
  ambientes Ambiente[]
  galpones Galpon[]
  jaulas_corrales JaulaCorral[]
  animales Animal[]
  observaciones Observacion[]
  pesos Peso[]
  inventarios Inventario[]
  movimientos_inventario MovimientoInventario[]
  alertas Alerta[]
  audit_logs AuditLog[]
  
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt
}
```

#### USUARIO (identidad global)

```prisma
model Usuario {
  id String @id @default(cuid())

  email String @unique
  password_hash String
  nombre String
  apellido String

  /** null = usuario solo de tenant(s). "superadmin" = operación de plataforma (sin datos de granja por defecto). */
  nivel_plataforma String?       // null | "superadmin"

  activo Boolean @default(true)

  membresias GranjaMiembro[]

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@index([email])
}

/** Una fila por (usuario, granja): el rol OPERATIVO vive aquí — no duplicar en Usuario. */
model GranjaMiembro {
  id String @id @default(cuid())
  usuario_id String
  granja_id String

  usuario Usuario @relation(fields: [usuario_id], references: [id], onDelete: Cascade)
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)

  rol RolGranja
  permisos_extra Json?           // Overrides opcionales (post-MVP)

  activo Boolean @default(true)

  created_at DateTime @default(now())
  updated_at DateTime @updatedAt

  @@unique([usuario_id, granja_id])
  @@index([granja_id])
  @@index([usuario_id])
}
```

#### AMBIENTE

```prisma
model Ambiente {
  id String @id @default(cuid())
  granja_id String
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  
  nombre String                  // "Reproducción", "Maternidad", "Cría", etc.
  tipo String
  descripcion String?
  
  galpones Galpon[]
  
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt
  
  @@index([granja_id])
}
```

#### GALPÓN

```prisma
model Galpon {
  id String @id @default(cuid())
  granja_id String
  ambiente_id String
  
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  ambiente Ambiente @relation(fields: [ambiente_id], references: [id], onDelete: Cascade)
  
  nombre String
  numero Int
  descripcion String?
  
  // LAYOUT MATRIZ (IMPORTANTE)
  layout_tipo String             // "matriz" | "lineal"
  numero_filas Int?
  numero_columnas Int?
  
  jaulas_corrales JaulaCorral[]
  
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt
  
  @@index([granja_id])
  @@index([ambiente_id])
}
```

#### JAULA/CORRAL (UNIDAD FÍSICA)

```prisma
model JaulaCorral {
  id String @id @default(cuid())
  granja_id String
  galpon_id String
  
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  galpon Galpon @relation(fields: [galpon_id], references: [id], onDelete: Cascade)
  
  // IDENTIFICACIÓN ÚNICA
  codigo_jaula String @unique    // "JAULA_MAT_001"
  codigo_qr String @unique
  
  // UBICACIÓN EN MATRIZ
  ubicacion_fila Int?
  ubicacion_columna Int?
  ubicacion_descripcion String?  // "Fila 1, Columna 3"
  
  // OCUPACIÓN
  animal_madre_id String?
  animal_madre Animal? @relation("JaulaComoMadre", fields: [animal_madre_id], references: [id])
  
  lechones Animal[] @relation("JaulaComoLechon")
  
  // ESTADO
  estado String                  // "limpia", "sucia", "mantenimiento"
  estado_detalles Json?          // {
                                 //   bebedero, comedero, piso, nido
                                 // }
  
  // RELACIONES
  observaciones_diarias Observacion[]
  
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt
  
  @@index([granja_id])
  @@index([galpon_id])
  @@unique([granja_id, codigo_jaula])
}
```

#### ANIMAL

```prisma
model Animal {
  id String @id @default(cuid())
  granja_id String
  jaula_corral_actual String?
  
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  jaula_actual JaulaCorral? @relation("JaulaComoMadre", fields: [jaula_corral_actual], references: [id])
  
  jaula_como_lechon JaulaCorral? @relation("JaulaComoLechon", fields: [jaula_corral_actual], references: [id])
  
  // IDENTIFICACIÓN
  tipo String                    // "madre", "lechon", "verraço"
  numero_oreja String @unique
  codigo_qr String @unique
  sexo String?                   // "macho", "hembra"
  
  // UBICACIÓN Y ESTADO
  ambiente_actual String?
  edad_dias Int?
  peso_actual_kg Float?
  estado String                  // "vivo", "muerto", "vendido", "descartado"
  
  // INFORMACIÓN REPRODUCTIVA (Para madres)
  madre_info Json?               // {
                                 //   numero_partos,
                                 //   fecha_nacimiento,
                                 //   ciclo_actual: {estado, fecha, lechones}
                                 // }
  
  // HISTORIAL
  historial_ubicacion Json[]     // [{
                                 //   jaula_corral_id,
                                 //   ambiente,
                                 //   fecha_entrada,
                                 //   fecha_salida
                                 // }]
  
  pesos Peso[]
  observaciones Observacion[]
  medicinas Json[]               // Histórico de medicinas aplicadas
  
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt
  
  @@index([granja_id])
  @@index([numero_oreja])
  @@index([jaula_corral_actual])
}
```

#### OBSERVACIÓN DIARIA

```prisma
model Observacion {
  id String @id @default(cuid())
  granja_id String
  jaula_corral_id String
  animal_id String?
  
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  jaula_corral JaulaCorral @relation(fields: [jaula_corral_id], references: [id], onDelete: Cascade)
  animal Animal? @relation(fields: [animal_id], references: [id], onDelete: SetNull)
  
  // INFORMACIÓN
  fecha DateTime
  registrado_por String
  
  tipo String                    // "comportamiento", "consumo", "enfermedad", "muerte", "evento"
  severidad String               // "baja", "media", "alta"
  
  descripcion String
  fotos String[]                 // URLs S3
  
  // DATOS ESPECÍFICOS
  jaula_detalles Json?           // limpieza, agua, alimento, bebedero
  animal_detalles Json?          // comportamiento, consumo, enfermedad visible
  
  // ALERTAS GENERADAS
  alertas_generadas String[]
  
  created_at DateTime @default(now())
  
  @@index([granja_id])
  @@index([jaula_corral_id])
  @@index([fecha])
}
```

#### PESO

```prisma
model Peso {
  id String @id @default(cuid())
  granja_id String
  animal_id String
  
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  animal Animal @relation(fields: [animal_id], references: [id], onDelete: Cascade)
  
  peso_kg Float
  fecha DateTime
  registrado_por String
  
  created_at DateTime @default(now())
  
  @@index([granja_id])
  @@index([animal_id])
  @@index([fecha])
}
```

#### INVENTARIO (FLEXIBLE - Medicina, Alimento, Herramientas)

```prisma
model Inventario {
  id String @id @default(cuid())
  granja_id String
  
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  
  // IDENTIFICACIÓN
  codigo String @unique
  nombre String
  descripcion String?
  
  // TIPO Y UNIDAD
  tipo TipoInventario
  subtipo String?
  unidad_base UnidadInventario
  
  // ESPECIFICACIONES (JSON flexible)
  especificaciones Json?         // Dinámico según tipo
  
  // PROVEEDORES
  proveedores Json?
  
  // CONFIGURACIÓN DE STOCK
  stock_minimo_alerta Int @default(10)
  stock_maximo_sugerido Int?
  
  // STOCK ACTUAL (Desnormalizado)
  stock_total_unidades Int @default(0)
  stock_kg_total Float?
  ultimo_movimiento DateTime?
  
  // PARA ALIMENTO
  es_alimento_bolsa Boolean @default(false)
  peso_por_bolsa_kg Float?
  cantidad_bolsas Int @default(0)
  
  // UBICACIÓN Y METADATA
  ubicacion_almacen String?
  requiere_refrigeracion Boolean @default(false)
  temperatura_almacenamiento Float?
  imagen_url String?
  requiere_receta Boolean @default(false)
  
  // RELACIONES
  movimientos MovimientoInventario[]
  bolsas BolsaInventario[]
  stock Stock?
  
  activo Boolean @default(true)
  
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt
  
  @@index([granja_id])
  @@index([tipo])
}
```

#### BOLSA INVENTARIO (Para Alimento - Unidades Individuales)

```prisma
model BolsaInventario {
  id String @id @default(cuid())
  granja_id String
  inventario_id String
  
  inventario Inventario @relation(fields: [inventario_id], references: [id], onDelete: Cascade)
  
  // IDENTIFICACIÓN ÚNICA
  numero_bolsa String @unique    // "BAL_INIC_LECH_001"
  codigo_qr String @unique
  
  // ORIGEN
  lote_proveedor String
  fecha_fabricacion DateTime
  fecha_vencimiento DateTime
  proveedor String
  numero_factura String
  
  // PESO
  peso_declarado_kg Float
  peso_actual_kg Float
  porcentaje_consumido Float?
  
  // UBICACIÓN
  ubicacion_almacen String?
  
  // ESTADO
  estado String                  // "nueva", "abierta", "vencida", "descartada"
  
  // TRAZABILIDAD
  fecha_recepcion DateTime
  fecha_apertura DateTime?
  fecha_ultimo_consumo DateTime?
  fecha_descarte DateTime?
  
  recibido_por String
  abierto_por String?
  descartado_por String?
  
  // HISTORIAL DE CONSUMO
  consumos Json[]                // [{fecha, jaula_corral_id, kg_consumidos}]
  
  fotos String[]
  notas String?
  
  created_at DateTime @default(now())
  updated_at DateTime @updatedAt
  
  @@index([granja_id])
  @@index([inventario_id])
  @@index([estado])
  @@index([fecha_vencimiento])
}
```

#### MOVIMIENTO INVENTARIO (Transacciones)

```prisma
model MovimientoInventario {
  id String @id @default(cuid())
  granja_id String
  inventario_id String
  
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  inventario Inventario @relation(fields: [inventario_id], references: [id], onDelete: Cascade)
  
  // TIPO
  tipo TipoMovimiento
  
  // DETALLES (JSON flexible según tipo)
  entrada Json?                  // Entrada: numero_bolsas, peso, lote, vencimiento, etc.
  salida Json?                   // Salida: jaula, kg, animal_id, diagnostico, etc.
  ajuste Json?                   // Ajuste: motivo, cantidad, etc.
  transferencia Json?            // Transferencia: desde, hacia
  descarte Json?                 // Descarte: motivo, cantidad
  
  // TRACKING
  cantidad_neta Float
  unidad String
  saldo_anterior Int
  saldo_nuevo Int
  saldo_kg_anterior Float?
  saldo_kg_nuevo Float?
  
  // DOCUMENTO
  fotos String[]
  documento_url String?
  
  // AUDITORÍA
  registrado_por String
  revisado_por String?
  aprobado_por String?
  notas String?
  
  fecha_movimiento DateTime @default(now())
  created_at DateTime @default(now())
  
  @@index([granja_id])
  @@index([inventario_id])
  @@index([tipo])
  @@index([fecha_movimiento])
}
```

#### STOCK (Vista Real-Time)

```prisma
model Stock {
  id String @id @default(cuid())
  granja_id String
  inventario_id String @unique
  
  inventario Inventario @relation(fields: [inventario_id], references: [id], onDelete: Cascade)
  
  // ESTADO ACTUAL
  cantidad_total_unidades Int
  cantidad_total_kg Float?
  
  // PARA ALIMENTO
  bolsas_totales Int?
  bolsas_nuevas Int?
  bolsas_abiertas Int?
  bolsas_vencidas Int?
  
  // ALERTAS
  stock_bajo Boolean @default(false)
  proximo_vencimiento Boolean @default(false)
  
  // PROYECCIONES
  consumo_diario_promedio_unidades Float?
  consumo_diario_promedio_kg Float?
  dias_estimados_stock Int?
  fecha_estimada_reorden DateTime?
  cantidad_reorden_sugerida Int?
  
  ultimo_movimiento DateTime?
  ultimo_movimiento_tipo String?
  
  updated_at DateTime @updatedAt
  
  @@index([granja_id])
}
```

#### ALERTA

```prisma
model Alerta {
  id String @id @default(cuid())
  granja_id String
  
  granja Granja @relation(fields: [granja_id], references: [id], onDelete: Cascade)
  
  tipo String                    // "mortalidad", "consumo_bajo", "peso_bajo", "stock_bajo", "vencimiento", etc.
  severidad String               // "baja", "media", "alta"
  
  jaula_corral_id String?
  animal_id String?
  inventario_id String?
  
  mensaje String
  descripcion String?
  
  leida Boolean @default(false)
  fecha_creacion DateTime @default(now())
  fecha_lectura DateTime?
  
  accion_tomada String?
  
  created_at DateTime @default(now())
  
  @@index([granja_id])
  @@index([severidad])
  @@index([leida])
}
```

#### AUDIT LOG

```prisma
model AuditLog {
  id String @id @default(cuid())
  granja_id String
  
  entidad String                 // "Inventario", "Animal", "JaulaCorral", etc.
  entidad_id String
  accion String                  // "crear", "editar", "eliminar"
  
  usuario_id String
  descripcion String
  cambios Json?                  // Antes/después
  
  fecha DateTime @default(now())
  
  @@index([granja_id])
  @@index([fecha])
}
```

---

## 9. API ENDPOINTS

### 9.1 Autenticación

```
POST   /api/auth/register          # Opcional: solo si abrís registro público; por defecto invitación/admin
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/refresh
GET    /api/auth/me                # Usuario + membresías + granja_activa
PATCH  /api/auth/me/granja-activa  # Body: { granja_id } — validar membresía
POST   /api/auth/forgot-password   # Email → token (MVP o Fase inmediata)
POST   /api/auth/reset-password    # Token + nueva contraseña
```

### 9.1b Plataforma (SuperAdmin)

```
GET    /api/admin/granjas          # Lista / búsqueda (paginación)
POST   /api/admin/granjas          # Crear granja + primer ADMIN_GRANJA (usuario o invitación)
PATCH  /api/admin/granjas/:id      # Suscripción, módulos, estado
GET    /api/admin/metricas        # Opcional: KPIs globales
```

### 9.2 Granjas

```
POST   /api/granjas                    # Crear (SuperAdmin)
GET    /api/granjas                    # Listar granjas del usuario
GET    /api/granjas/:id                # Detalles granja
PUT    /api/granjas/:id                # Editar (Admin)
PATCH  /api/granjas/:id/modulos        # Cambiar módulos (SuperAdmin)
```

### 9.3 Infraestructura

```
POST   /api/granjas/:granjaId/ambientes
GET    /api/granjas/:granjaId/ambientes
GET    /api/granjas/:granjaId/ambientes/:id

POST   /api/granjas/:granjaId/galpones
GET    /api/granjas/:granjaId/galpones
GET    /api/granjas/:granjaId/galpones/:id/mapa

POST   /api/granjas/:granjaId/jaulas
GET    /api/granjas/:granjaId/jaulas
GET    /api/granjas/:granjaId/jaulas/:id
GET    /api/granjas/:granjaId/jaulas/qr/:codigo
POST   /api/granjas/:granjaId/jaulas/:id/ocupar
POST   /api/granjas/:granjaId/jaulas/:id/desocupar
```

### 9.4 Animales

```
POST   /api/granjas/:granjaId/animales
GET    /api/granjas/:granjaId/animales
GET    /api/granjas/:granjaId/animales/:id
PUT    /api/granjas/:granjaId/animales/:id
GET    /api/granjas/:granjaId/animales/:id/historial-ubicacion
GET    /api/granjas/:granjaId/animales/:id/pesos
```

### 9.5 Observaciones

```
POST   /api/granjas/:granjaId/observaciones
GET    /api/granjas/:granjaId/observaciones
GET    /api/granjas/:granjaId/jaulas/:jaulaId/observaciones
GET    /api/granjas/:granjaId/animales/:animalId/observaciones
```

### 9.6 Pesos

```
POST   /api/granjas/:granjaId/pesos
GET    /api/granjas/:granjaId/pesos/:animalId
GET    /api/granjas/:granjaId/jaulas/:jaulaId/pesos-promedio
```

### 9.7 Inventario

```
POST   /api/granjas/:granjaId/inventario
GET    /api/granjas/:granjaId/inventario
GET    /api/granjas/:granjaId/inventario/:id
PUT    /api/granjas/:granjaId/inventario/:id
GET    /api/granjas/:granjaId/inventario?tipo=ALIMENTO
GET    /api/granjas/:granjaId/inventario?tipo=MEDICINA
```

### 9.8 Movimientos Inventario

```
POST   /api/granjas/:granjaId/movimientos-inventario
       # {inventario_id, tipo: "ENTRADA"|"SALIDA"|"AJUSTE", entrada/salida/ajuste: {...}}

GET    /api/granjas/:granjaId/movimientos-inventario
GET    /api/granjas/:granjaId/inventario/:inventarioId/movimientos
```

### 9.9 Bolsas Alimento

```
GET    /api/granjas/:granjaId/bolsas-alimento
GET    /api/granjas/:granjaId/bolsas-alimento/:id
GET    /api/granjas/:granjaId/bolsas-alimento/qr/:codigo
```

### 9.10 Stock

```
GET    /api/granjas/:granjaId/stock
GET    /api/granjas/:granjaId/stock/:inventarioId
GET    /api/granjas/:granjaId/stock/alertas
```

### 9.11 Alertas

```
GET    /api/granjas/:granjaId/alertas
GET    /api/granjas/:granjaId/alertas/:id
PATCH  /api/granjas/:granjaId/alertas/:id/leer
POST   /api/granjas/:granjaId/alertas/:id/accion
```

### 9.12 Reportes

```
GET    /api/granjas/:granjaId/reportes/mortalidad/:periodo
GET    /api/granjas/:granjaId/reportes/consumo/:tipo/:periodo
GET    /api/granjas/:granjaId/reportes/pesos/:periodo
GET    /api/granjas/:granjaId/reportes/inventario/:tipo
GET    /api/granjas/:granjaId/reportes/vencimientos
GET    /api/granjas/:granjaId/reportes/costos/:tipo
```

### 9.13 Usuarios y membresías (por granja)

**Nota**: Toda esta sección exige membresía con rol `ADMIN_GRANJA` en `:granjaId` (salvo rutas `/api/admin/*` para provisión inicial).

```
GET    /api/granjas/:granjaId/usuarios              # Lista miembros + rol + estado
POST   /api/granjas/:granjaId/usuarios              # Alta: email, nombre, rol (invite o set password inicial)
GET    /api/granjas/:granjaId/usuarios/:miembroId
PATCH  /api/granjas/:granjaId/usuarios/:miembroId    # Cambiar rol, activo, permisos_extra
DELETE /api/granjas/:granjaId/usuarios/:miembroId  # Baja lógica (activo=false) — preferido vs borrado físico
POST   /api/granjas/:granjaId/usuarios/:miembroId/reinvite
```

**Autorización por endpoint** (resumen): aplicar **política por `RolGranja`** según §2.8; operaciones destructivas o de configuración solo `ADMIN_GRANJA`; inventario sensible según rol.

---

## 10. DASHBOARD Y REPORTES

### 10.1 Dashboard Web (Admin)

**Vista Principal**:
- Resumen operativo (animales, alertas, inventario)
- Métricas clave (mortalidad %, conversión alimento)
- Alertas críticas en tiempo real
- Acceso rápido a funciones principales

**Secciones**:
- Infraestructura (galpones, ocupación)
- Animales (vivos, muertos, vendidos)
- Observaciones (historial diario)
- Inventario (stock por tipo)
- Reportes y análisis

---

### 10.2 Dashboard Mobile (Cuidador)

**Minimal y Rápido**:
- Alertas del día
- Registrar observación (scan QR)
- Registrar peso
- Registrar consumo alimento
- Historial reciente
- Modo offline

---

### 10.3 Reportes Principales

**Mortalidad**:
- Por sección y período
- Causas probables
- Tendencias

**Consumo**:
- Por tipo alimento y sección
- Promedio diario
- Proyecciones de stock

**Pesos**:
- Ganancia promedio
- Desviaciones
- Conversión alimento

**Inventario**:
- Stock actual
- Movimientos
- Costos
- Vencimientos próximos

---

## 11. STACK TECNOLÓGICO

### Frontend (Web)
- **Next.js 14+** (App Router)
- **React 18+**
- **TypeScript**
- **shadcn/ui** (componentes)
- **Tailwind CSS**
- **Tanstack Query v5** (data fetching)
- **Tanstack Table v8** (tablas)
- **Zod** (validación)

### Frontend (Mobile)
- **React Native 0.73+**
- **Expo**
- **React Navigation**
- **Tanstack Query v5**
- **AsyncStorage** (offline)
- **expo-camera** (QR scanning)

### Backend
- **Node.js 20+ LTS**
- **Next.js API Routes** (o Express si es necesario)
- **TypeScript**
- **Prisma ORM**
- **PostgreSQL 15+**
- **Redis 7+** (cache, sessions)
- **Bull** (job queue)
- **next-auth** (autenticación)

### Infraestructura
- **Railway / Render** (hosting)
- **AWS S3** (fotos, archivos)
- **Docker** (containers)
- **GitHub Actions** (CI/CD)

### Librerías Clave
```json
{
  "@prisma/client": "^5.0.0",
  "next-auth": "^4.24.0",
  "@next-auth/prisma-adapter": "^1.0.0",
  "@tanstack/react-query": "^5.0.0",
  "@tanstack/react-table": "^8.0.0",
  "zod": "^3.22.0",
  "qrcode": "^1.5.3",
  "expo-camera": "^14.0.0",
  "recharts": "^2.10.0",
  "bull": "^4.11.0",
  "redis": "^4.6.0"
}
```

---

## 12. ROADMAP DE DESARROLLO

### Sprint 0: Setup Inicial (1 semana)
- [ ] Repo + estructura carpetas
- [ ] PostgreSQL + Redis local (docker-compose)
- [ ] Next.js + Prisma setup
- [ ] React Native + Expo setup
- [ ] **Schema IAM**: `Usuario`, `GranjaMiembro`, `RolGranja`, `nivel_plataforma` (superadmin)
- [ ] **Autenticación**: login, sesión, `GET/PATCH /api/auth/me` y granja activa
- [ ] **CRUD miembros**: endpoints §9.13 + página web mínima `/usuarios` (admin granja)
- [ ] **Seed**: primer SuperAdmin + demo (opcional)
- [ ] Middleware multi-tenant alineado con §4.2–4.3

### Sprint 1: Infraestructura (2 semanas)
- [ ] CRUD Ambiente, Galpón, JaulaCorral
- [ ] Generación automática de jaulas (matriz)
- [ ] Generación de códigos QR
- [ ] Dashboard infraestructura

### Sprint 2: Animales (1.5 semanas)
- [ ] CRUD Animal
- [ ] Asignación a jaula
- [ ] Historial de ubicación
- [ ] Búsqueda por oreja

### Sprint 3: Observaciones (1.5 semanas)
- [ ] API registrar observación
- [ ] App scan QR
- [ ] Sincronización offline
- [ ] Notificaciones push

### Sprint 4: Pesos y Medicina (1.5 semanas)
- [ ] Registrar pesos
- [ ] Inventario medicina flexible
- [ ] Movimientos entrada/salida

### Sprint 5: Alimento y Stock (2 semanas)
- [ ] Inventario alimento flexible
- [ ] Entrada de múltiples bolsas
- [ ] Consumo por bolsa
- [ ] Stock real-time

### Sprint 6: Alertas (1 semana)
- [ ] Lógica de alertas (mortalidad, consumo, stock)
- [ ] Notificaciones
- [ ] Dashboard alertas

### Sprint 7: Reportes (1.5 semanas)
- [ ] Reportes básicos
- [ ] Gráficos
- [ ] Exportar PDF/Excel

### Sprint 8: Pulir + Testing (1.5 semanas)
- [ ] Bug fixes
- [ ] UX usuarios invitaciones, permisos granulares (`permisos_extra`) si aplica
- [ ] Testing
- [ ] Performance
- [ ] Documentación

**Total**: 12 semanas ≈ 3 meses (**Sprint 0 incluye IAM completo para no bloquear operación**)

---

## 13. CRITERIOS DE ÉXITO

### MVP v1 Está Listo Cuando:

**Funcionalidad**
- [ ] Todas las secciones operativas
- [ ] Trazabilidad completa
- [ ] Alertas funcionando
- [ ] Offline-first operativo

**Performance**
- [ ] Carga web < 3s
- [ ] Carga mobile < 2s
- [ ] Búsquedas < 500ms

**Usabilidad**
- [ ] Cuidador registra observación en < 1 minuto
- [ ] Admin configura granja en < 15 minutos
- [ ] UI intuitiva

**Confiabilidad**
- [ ] 99.5% uptime
- [ ] Datos nunca se pierden
- [ ] Sincronización offline correcta

**Seguridad**
- [ ] Autenticación segura
- [ ] Multi-tenancy garantizado
- [ ] Auditoría completa
- [ ] SQL injection mitigado

---

## PRÓXIMOS PASOS

1. **Crear repo con estructura**
2. **Setup PostgreSQL + Redis (docker-compose)**
3. **Implementar Prisma schema**
4. **Crear migraciones**
5. **Comenzar con Sprint 0 y 1**

---

## NOTAS IMPORTANTES

### Multi-Tenancy (CRÍTICA)
- CADA query filtra por `granja_id`
- CADA endpoint valida que usuario pertenece a granja
- NO hay excepciones

### Trazabilidad (CRÍTICA)
- Historial de ubicación animal (completo)
- Historial de ocupación jaula (quién estuvo dónde)
- Auditlog de todas las transacciones

### Offline-First (CRÍTICA)
- App mobile funciona SIN internet
- Sincronización transparente when online
- Nunca perder datos registrados offline

### QR Scanning (CRÍTICA)
- Debe ser RÁPIDO
- Fallback manual si no funciona

---

**Status**: 🟢 READY FOR CLAUDE CODE

Este PRD es completo, detallado y listo para que Claude Code comience el desarrollo.

