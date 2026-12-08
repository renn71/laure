# Despliegue

## Servidor (API, web y base)

1. Copiar `env.production.example` a `.env.production` y completar.
2. `docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build` (aplica las migraciones solo).
3. Poner un proxy con HTTPS delante de `127.0.0.1:3021` (web) y `127.0.0.1:3020` (API).
4. Programar `scripts/backup-db.sh` en cron y copiar la carpeta `backups/` fuera del servidor.

Sin `SMTP_URL` no se envía el correo de recuperar contraseña.

## Base que ya existía (creada antes de la línea base de migraciones)

Hacer un respaldo primero. Luego, una sola vez, desde `packages/database`:

```
npx prisma migrate resolve --applied 20261107000000_baseline
npx prisma migrate deploy
```

## App móvil

```
cd packages/app
npx eas-cli build --profile preview --platform android
```

Antes, cambiar `EXPO_PUBLIC_API_URL` en `packages/app/eas.json` por la dirección real de la API.
