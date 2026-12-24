# Despliegue (gratis)

Todo corre en el servidor propio (VM `server`), publicado con Cloudflare Tunnel. No usa Vercel, GitHub Actions ni servicios pagos.

| | Dirección | Dónde |
|---|---|---|
| Web | https://desa.lezzz.lol | contenedor `laure-web-1` (puerto local 3105) |
| API (la usa la app del celular) | https://desa-api.lezzz.lol | contenedor `laure-api-1` (puerto local 3106) |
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

Las direcciones anteriores (`laure.lezzz.lol` y `laure-api.lezzz.lol`) siguen funcionando.

Cloudflare Tunnel: agregar al `ingress` de `/etc/cloudflared/config.yml` (antes del 404 final)

```
  - hostname: desa.lezzz.lol
    service: http://localhost:3105
  - hostname: desa-api.lezzz.lol
    service: http://localhost:3106
```

y luego `cloudflared tunnel route dns server desa.lezzz.lol`, lo mismo para `desa-api`, y `sudo systemctl restart cloudflared`.

Backups: `laure:laure` está en la lista de `~/apps/backup-dbs.sh` (diario, 7 días en el servidor y 30 en `D:\backups-server`), junto con las fotos (`laure-fotos_AAAA-MM-DD.tar.gz`). Restauración probada el 2026-12-24.

Restaurar fotos: `docker exec -i laure-api-1 tar -xzf - -C /app/uploads < laure-fotos_AAAA-MM-DD.tar.gz`

## Avisos al celular

Expo (`@braian7/greeet`) + Firebase (`desa-granja-porcina`), los dos gratis. `google-services.json` vive en `~/.laure` de la PC que compila, no en el repo. Para que lleguen a Android, la clave de cuenta de servicio de Firebase tiene que estar cargada en Expo (Credentials → Android → FCM V1).

## Demo

```
docker exec laure-api-1 pnpm --filter @greeet/database seed    # usuarios, granjas e instalaciones
docker exec laure-api-1 pnpm --filter @greeet/api seed:demo    # 14 meses de historia (tarda unos minutos)
```

## Correo

Resend gratis (3000 por mes), con la misma cuenta que sarao y el dominio `lezzz.lol` ya verificado: `SMTP_URL=smtps://resend:<clave>@smtp.resend.com:465`. Sin `SMTP_URL` los correos solo se escriben en el log.

## App del celular (APK propio, sin Play Store ni EAS)

Igual que liria: el APK se compila en tu PC y se publica en la propia API. Los celulares ven "Versión X disponible" en Inicio y se actualizan con un toque.

```
pnpm --filter @greeet/app build:apk                                   # solo compilar (queda en packages/app/dist)
pnpm --filter @greeet/app publish:apk -- --notes "Qué cambió"         # sube la versión, compila y publica
```

- Necesita Android SDK y Java en la PC (ya están). Compila en `C:\lbl` para esquivar el límite de rutas de Windows.
- Token de publicación: `~/.laure/publish-token` en la PC, y el mismo valor como `MOBILE_PUBLISH_TOKEN` en `~/apps/laure/.env`.
- El primer APK se instala a mano: descargarlo de `https://desa-api.lezzz.lol/app-version/apk` en el celular. Después se actualiza solo desde la app.
- Firma: sin clave propia usa la de debug. Para usar una propia, crear un keystore y poner `LAURE_UPLOAD_STORE_FILE`, `LAURE_UPLOAD_STORE_PASSWORD`, `LAURE_UPLOAD_KEY_ALIAS` y `LAURE_UPLOAD_KEY_PASSWORD` en `~/.gradle/gradle.properties`. Elegirla antes de repartir la app: un celular solo actualiza encima si la firma es la misma.
- Las notificaciones push usan el servicio gratis de Expo y necesitan el id del proyecto: `cd packages/app && npx eas-cli init` una sola vez (no compila nada en la nube).
