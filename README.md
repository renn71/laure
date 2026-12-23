# Dehesa — monorepo

> Producto: **Dehesa** (software de gestión porcina). Los paquetes, la base de datos y las claves internas siguen usando el identificador técnico `greeet`; el servidor, los contenedores y el repositorio, `laure` (nombre anterior).

Estructura con [pnpm workspaces](https://pnpm.io/workspaces):

| Paquete        | Carpeta           | Rol                          |
|----------------|-------------------|------------------------------|
| `@greeet/app`  | `packages/app`    | Expo (React Native / app)    |
| `@greeet/web`  | `packages/web`    | Next.js (web)               |
| `@greeet/api`  | `packages/api`    | API Node (**Fastify**)      |

## Requisitos

- Node.js compatible con los paquetes
- [pnpm](https://pnpm.io/installation)
- **PostgreSQL** (14+ recomendado), **local** o remoto según configures. Docker es **opcional** (`pnpm docker:up`) si preferís Postgres en contenedor.

## Base de datos local (sin Docker)

1. Tené la base **`greeet`** creada. Con superusuario **`postgres`** suele alcanzar:

   ```sql
   CREATE DATABASE greeet;
   ```

   Si preferís usuario dedicado (coincide con `docker-compose.yml`):

   ```sql
   CREATE USER greeet WITH PASSWORD 'greeet_dev';
   CREATE DATABASE greeet OWNER greeet;
   ```

2. **`packages/database`**: copiá **`.env.example`** → **`.env`**. Para Postgres local típico suele usarse:

   `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/greeet"`  
   (adaptá usuario/clave a los tuyos.)

3. Migraciones y seed (**desde la raíz del repo**):

   ```bash
   pnpm db:migrate:dev
   pnpm db:seed
   ```

   `pnpm db:seed` carga la base (planes, usuarios, granjas, instalaciones, almacenes y cajas) y después simula **14 meses de historia** llamando a la API real: servicios, partos, destetes, lotes, pesajes, alimento, sanidad, compras, ventas, cobros, gastos, bioseguridad, tareas y alertas. Tarda un par de minutos. Para generarla de nuevo: `pnpm db:seed:reset` (borra solo la historia de las granjas de demostración).

   También cubre: muertes de lechones con causa, rezagados separados en otro lote, tratamientos en varias dosis, fotos en observaciones y tratamientos, verraco comprado con cuarentena, transferencias entre almacenes (la última queda en tránsito para recibirla desde el celular), pedidos y ventas anulados, facturas anuladas, sospechas de enfermedad avisadas a SENASAG, parámetros propios de la granja (ración de madres) y avisos al celular (tareas asignadas, resumen de la mañana y eventos sanitarios, visibles en la bandeja Avisos de la app).

   | Usuario | Clave | Para probar |
   |---|---|---|
   | `admin@farm.local` | `farmAdmin12345` | Granja San Isidro: completa, 24 madres, todos los módulos |
   | `caretaker@`, `vet@`, `security@`, `warehouse@farm.local` | `user12345` | La misma granja con otros roles |
   | `rosa@farm.local` | `farmAdmin12345` | Granja Doña Rosa: chica, con "Solo lo básico" y venta simple |
   | `nueva@farm.local` | `farmAdmin12345` | Granja Nueva Esperanza: vacía, para ver "Primeros pasos" |
   | `super@greeet.local` | `admin12345` | Plataforma (superadmin) |

   Si Prisma muestra **P3006** y un error tipo `syntax error at or near "﻿"`, suele ser un **UTF-8 BOM** al inicio de `prisma/migrations/**/migration.sql`: guardalo como **UTF-8 sin BOM**.

4. **`packages/api`**: copiá **`.env.example`** → **`.env`**. Poné el mismo **`DATABASE_URL`** que en `packages/database` si lo usás ahí; Prisma **solo** lee el `.env` de **`packages/database`** al correr `pnpm db:*`.

### Docker (opcional)

Si usás **`pnpm docker:up`**, podés usar **`DATABASE_URL`** con usuario **`greeet`**, clave **`greeet_dev`**, base **`greeet`** (ver comentarios en `packages/database/.env.example`).

## Instalación

En la raíz del repo:

```bash
pnpm install
```

## Desarrollo

- Web: `pnpm dev:web`
- API: `pnpm dev:api` (por defecto `http://localhost:3020`; web en `http://localhost:3021`)
- App Expo: `pnpm dev:app`

O en paralelo (cada workspace con script `dev`):

```bash
pnpm dev
```

**Nota:** La app `@greeet/app` usa Expo; si Metro falla resolviendo módulos, mantén `.npmrc` con `node-linker=hoisted`.

## Cobro de suscripciones

El programador de la API (cada 30 min) maneja el cobro solo: emite la factura del siguiente periodo 7 días antes de que termine (también al terminar la prueba gratis), marca vencidas las impagas (la granja queda "en mora" pero sigue trabajando) y, pasado el periodo de gracia, la pasa a **solo lectura** sin perder datos. La granja paga por QR o transferencia y avisa desde **Configuración → Mi plan → "Ya pagué"**; el superadmin confirma en **Plataforma → Facturas → Cobrar** y la granja se reactiva al instante. Los datos de pago (texto, QR y contacto) se cargan en **Plataforma → Cobro**. Cada paso avisa por correo (requiere `SMTP_URL`) y al celular.

Variables de la API: `BILLING_AUTOMATION=0` lo apaga (cobro manual), `BILLING_GRACE_DAYS` cambia los días de gracia (15 por defecto).

Lo cargado en el celular sin señal mientras la granja está en solo lectura no se pierde: queda en el teléfono y se envía cuando se regulariza.

## Git

Antes algunos proyectos vivían cada uno con su `.git`; en este monorepo conviene **un único repo** en la carpeta raíz `greeet/` (elimina `.git` dentro de `packages/app` y `packages/web` si ya no aplican como repos separados).
