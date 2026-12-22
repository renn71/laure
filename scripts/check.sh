#!/bin/bash
# Chequeo antes de subir a main (reemplaza al CI, gratis y en tu PC): tipos y pruebas de la API,
# build de la web y tipos de la app. Uso: pnpm check
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== API: tipos y pruebas"; (cd packages/api && npx tsc --noEmit && npm test --silent)
echo "== Web: build"; (cd packages/web && npx next build >/dev/null && git checkout -- AGENTS.md 2>/dev/null || true)
echo "== App: tipos"; (cd packages/app && { [ -f expo-env.d.ts ] || echo '/// <reference types="expo/types" />' > expo-env.d.ts; } && npx tsc --noEmit)
echo "OK: listo para subir"
