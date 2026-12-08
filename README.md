# Laurë — monorepo

> Producto: **Laurë** (software de gestión porcina). Los paquetes, la base de datos y las claves internas siguen usando el identificador técnico `greeet`.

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

## Git

Antes algunos proyectos vivían cada uno con su `.git`; en este monorepo conviene **un único repo** en la carpeta raíz `greeet/` (elimina `.git` dentro de `packages/app` y `packages/web` si ya no aplican como repos separados).
