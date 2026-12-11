#!/bin/bash
# Construit le dossier d'installation Windows : dist/IbraGest-Windows
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
OUT=dist/IbraGest-Windows
rm -rf "$OUT" && mkdir -p "$OUT/app/.next"
cp -R .next/standalone/. "$OUT/app/"
cp -R .next/static "$OUT/app/.next/static"
cp -R public "$OUT/app/public"
[ -f src/app/favicon.ico ] && cp src/app/favicon.ico "$OUT/app/public/favicon.ico"
cp tools/sync-agent.mjs windows/start-app.mjs windows/rs-init.mjs "$OUT/app/"
cp windows/install.ps1 windows/installer.cmd windows/LISEZ-MOI.txt "$OUT/"
rm -f "$OUT/app/.env" "$OUT/app/.env.local"
# .env du PC : base locale + Atlas pour la synchro (secrets repris de .env.local)
get() { grep -E "^$1=" .env.local | head -1 | cut -d= -f2-; }
{
  echo "MONGODB_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0"
  echo "MONGODB_DB=$(get MONGODB_DB || true)"
  echo "SESSION_SECRET=$(get SESSION_SECRET)"
  echo "ATLAS_MONGODB_URI=$(get MONGODB_URI)"
  echo "SYNC_ENABLED=1"
  echo "PORT=3000"
  echo "HOSTNAME=127.0.0.1"
} > "$OUT/app/.env"
test -d "$OUT/app/node_modules/mongodb" || { echo "mongodb absent du build standalone"; exit 1; }
echo "OK → $OUT  (contient les identifiants Atlas : ne pas partager publiquement)"
