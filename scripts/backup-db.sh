#!/usr/bin/env bash
# Respaldo diario de la base de producción. Cron: 0 2 * * * /ruta/laure/scripts/backup-db.sh
# Restaurar: docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
#            pg_restore -U laure -d laure --clean --if-exists < backups/laure_AAAAMMDD_HHMM.dump
set -euo pipefail
cd "$(dirname "$0")/.."
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p backups
file="backups/laure_$(date +%Y%m%d_%H%M).dump"
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres pg_dump -U laure -Fc laure > "$file.tmp"
mv "$file.tmp" "$file"
find backups -name 'laure_*.dump' -mtime +"$KEEP_DAYS" -delete
echo "Respaldo creado: $file"
# Las fotos viven en un volumen aparte de la base.
photos="backups/fotos_$(date +%Y%m%d_%H%M).tar.gz"
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T api tar -czf - -C /app/uploads . > "$photos.tmp"
mv "$photos.tmp" "$photos"
find backups -name 'fotos_*.tar.gz' -mtime +"$KEEP_DAYS" -delete
echo "Respaldo de fotos: $photos"
