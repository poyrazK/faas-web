#!/bin/sh
set -eu
: "${MIGRATION_DATABASE_URL:?Attach a release-only migration database binding.}"
export RUN_ECTO_MIGRATIONS=1
exec /app/bin/live_counter eval 'LiveCounter.Release.migrate()'
