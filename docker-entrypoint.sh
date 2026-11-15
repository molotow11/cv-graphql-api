#!/bin/sh
# Every start brings the database to the current schema and data before serving traffic.
# Both steps are idempotent, so restarts and redeploys are safe; `set -e` stops the
# container instead of serving an API over a half-prepared database.
set -e

echo "Applying database migrations..."
./node_modules/.bin/prisma migrate deploy

echo "Seeding database..."
node dist/prisma/seed.js

echo "Starting API..."
exec node dist/src/main.js
