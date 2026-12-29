#!/bin/bash
# Builds Loop and starts it on port 3000 with the local database.
cd "$(dirname "$0")/.."; L=${LOG:-.data}; mkdir -p "$L" .data
ss -ltn | grep -q :5433 || { setsid nohup node scripts/dev-db.mjs > "$L/db.log" 2>&1 < /dev/null & for i in $(seq 40); do ss -ltn | grep -q :5433 && break; sleep 0.5; done; }
node --env-file=.env.local scripts/migrate.mjs && npx next build > "$L/build.log" 2>&1 || { grep -A12 -i error "$L/build.log" | head -40; exit 1; }
[ -f .data/app.pid ] && kill "$(cat .data/app.pid)" 2>/dev/null; sleep 1
setsid nohup node node_modules/next/dist/bin/next start -p 3000 > "$L/app.log" 2>&1 < /dev/null & echo $! > .data/app.pid; for i in $(seq 20); do curl -s -o /dev/null localhost:3000 && break; sleep 0.5; done; echo running
