#!/bin/sh
set -euo pipefail

tables=$(psql "$MIGRATION_DATABASE_URL" -XAtc \
  "select count(*) from pg_tables where schemaname = 'public'")
clean=""
if [ "$tables" != "0" ]; then
  if [ "${REPLACE:-no}" != "yes" ]; then
    echo "public already has $tables tables, nothing to do"
    exit 0
  fi
  clean="--clean --if-exists"
fi

if [ -n "${DUMP_URL:-}" ]; then
  curl -fsSL "$DUMP_URL"
else
  pg_dump "$OLD_DATABASE_URL" -Fc --no-owner --no-acl
fi | pg_restore $clean --no-owner --no-acl --exit-on-error \
       --single-transaction -d "$MIGRATION_DATABASE_URL"

vacuumdb --analyze-only --schema=public -d "$MIGRATION_DATABASE_URL"
psql "$MIGRATION_DATABASE_URL" -XAtf counts.sql
