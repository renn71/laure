# Despliegue (gratis)

Todo corre en el servidor propio (VM `server`), publicado con Cloudflare Tunnel. No usa Vercel, GitHub Actions ni servicios pagos.

| | Dirección | Dónde |
|---|---|---|
| Web | https://laure.lezzz.lol | contenedor `laure-web-1` (puerto local 3105) |
| API (la usa la app del celular) | https://laure-api.lezzz.lol | contenedor `laure-api-1` (puerto local 3106) |
| Base de datos | — | contenedor `laure-db-1` (Postgres 16, volumen `laure_db_data`) |

- Secretos: `~/apps/laure/.env` (modelo en `deploy/env.server.example`). **No van al repo.**
- Código: `~/apps/laure/repo` (repo público, clonado por https).
- Compose: `docker-compose.server.yml` (proyecto `laure`). Aplica las migraciones solo antes de levantar la API.

## Cómo se publica un cambio

1. En tu PC: `pnpm check` (tipos, pruebas y builds; reemplaza al CI).
2. `git push origin laure:main`.
3. El servidor lo toma solo en menos de 10 minutos (`deploy-laure.timer`). Al instante: `ssh server ~/apps/laure/deploy.sh` (con `--force` reconstruye aunque no haya cambios).
4. Log: `ssh server tail -20 ~/apps/laure/deploy.log`. Si el build falla, sigue la versión anterior.

## Instalación (una sola vez, ya hecha)

```
mkdir -p ~/apps/laure && cd ~/apps/laure
git clone https://github.com/renn71/laure.git repo
cp repo/deploy/env.server.example .env && chmod 600 .env   # completar
cp repo/deploy/deploy.sh . && chmod +x deploy.sh
sudo cp repo/deploy/deploy-laure.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now deploy-laure.timer
./deploy.sh --force
```

Cloudflare Tunnel: agregar al `ingress` de `/etc/cloudflared/config.yml` (antes del 404 final)

```
  - hostname: laure.lezzz.lol
    service: http://localhost:3105
  - hostname: laure-api.lezzz.lol
    service: http://localhost:3106
```

y luego `cloudflared tunnel route dns server laure.lezzz.lol`, lo mismo para `laure-api`, y `sudo systemctl restart cloudflared`.

Backups: `laure:laure` está en la lista de `~/apps/backup-dbs.sh` (diario, 7 días en el servidor y 30 en `D:\backups-server`).

## Demo

```
docker exec laure-api-1 pnpm --filter @greeet/database seed    # usuarios, granjas e instalaciones
docker exec laure-api-1 pnpm --filter @greeet/api seed:demo    # 14 meses de historia (tarda unos minutos)
```

## Correo

Resend gratis (3000 por mes), con la misma cuenta que sarao y el dominio `lezzz.lol` ya verificado: `SMTP_URL=smtps://resend:<clave>@smtp.resend.com:465`. Sin `SMTP_URL` los correos solo se escriben en el log.

## App del celular

`packages/app/eas.json` ya apunta a `https://laure-api.lezzz.lol`. Build gratis con EAS (cuenta de Expo `braian7`):

```
cd packages/app
npx eas-cli init          # una sola vez: crea el proyecto y habilita las notificaciones
npx eas-cli build --profile preview --platform android
```
