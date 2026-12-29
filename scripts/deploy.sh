#!/bin/bash
# Copies only the app's own files (never settings, logs or tests) to a clean folder and publishes that. Usage: scripts/deploy.sh <folder> <vercel scope>
set -e; cd "$(dirname "$0")/.."; D="$1"; mkdir -p "$D"
rm -rf "$D"/{app,components,lib,server,db}
git ls-files -co --exclude-standard | grep -vE '^(\.claude|\.claude-logs|tests|scripts)/' | while read -r f; do [ -f "$f" ] && echo "$f"; done | tar cf - -T - | tar xf - -C "$D" --no-same-permissions --no-same-owner
[ -f .data/redact.txt ] && grep -rqFf .data/redact.txt "$D" --exclude-dir=.vercel && { echo 'A secret is in the upload folder. Stopped.'; exit 1; }
cd "$D" && cmd.exe /c "vercel deploy --prod --yes --scope $2" 2>&1 | tr -d '\r' | grep -E 'Error|error|Aliased|Production:' 
