#!/bin/bash
# Deploy automático de Dehesa (web + API): si hay commits nuevos en main, reconstruye y reinicia los contenedores.
# Va en el servidor como ~/apps/laure/deploy.sh; lo corre deploy-laure.timer cada 10 minutos.
# Al instante: ssh server ~/apps/laure/deploy.sh   (--force reconstruye aunque no haya cambios)
# Log: ~/apps/laure/deploy.log
set -uo pipefail
exec 9>/tmp/deploy-laure.lock; flock -n 9 || exit 0

BRANCH=main
REPO=/home/braia/apps/laure/repo
ENV_FILE=/home/braia/apps/laure/.env
LOG=/home/braia/apps/laure/deploy.log
COMPOSE="docker compose -f docker-compose.server.yml --env-file $ENV_FILE"
log() { echo "$(date '+%F %T') $*" >> "$LOG"; }

cd "$REPO" || exit 1
git fetch -q origin "$BRANCH" || { log "ERROR git fetch"; exit 1; }
OLD=$(git rev-parse HEAD); NEW=$(git rev-parse "origin/$BRANCH")
[ "$OLD" = "$NEW" ] && [ "${1:-}" != "--force" ] && exit 0

# La app del celular no corre en el servidor: sus cambios no reconstruyen nada.
CHANGED=$(git diff --name-only "$OLD" "$NEW" -- packages/api packages/web packages/database packages/shared pnpm-lock.yaml Dockerfile docker-compose.server.yml .dockerignore | wc -l)
git reset -q --hard "$NEW"
MSG=$(git log -1 --format='%h %an: %s')
if [ "$CHANGED" -eq 0 ] && [ "${1:-}" != "--force" ]; then
  log "sin cambios en web/api ($MSG), no se reconstruye"; exit 0
fi

log "DEPLOY $MSG"
if ! $COMPOSE build >> "$LOG" 2>&1; then log "ERROR en el build, sigue la versión anterior"; exit 1; fi
if ! $COMPOSE up -d >> "$LOG" 2>&1; then log "ERROR al levantar (¿falló la migración?)"; $COMPOSE logs migrate --tail 40 >> "$LOG" 2>&1; exit 1; fi
for i in $(seq 1 48); do
  a=$(docker inspect -f '{{.State.Health.Status}}' laure-api-1 2>/dev/null)
  w=$(docker inspect -f '{{.State.Health.Status}}' laure-web-1 2>/dev/null)
  [ "$a" = healthy ] && [ "$w" = healthy ] && { log "OK web y api sanas ($MSG)"; docker image prune -f >/dev/null 2>&1; exit 0; }
  sleep 5
done
log "ERROR web/api no quedaron sanas tras el deploy"; $COMPOSE logs api web --tail 40 >> "$LOG" 2>&1; exit 1
