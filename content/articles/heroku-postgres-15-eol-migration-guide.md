**Heroku stopped creating new PostgreSQL 15 databases on November 11, 2026, begins forced upgrades on January 28, 2027, and starts restricting access and deleting remaining Postgres 15 databases on February 28, 2027.** If you still run Postgres 15 on Heroku, you can either run a direct/follower upgrade inside Heroku before January 28 or migrate both your app and database via a signed PGBackups HTTPS URL—verified below with a `241 MB` (`1,100,000`-row) zero-laptop restore into managed PostgreSQL `18.7` in `13.2 seconds`.

## Heroku Postgres 15 EOL & related 2027 cutoffs

Dates checked against Heroku Dev Center changelogs on December 9, 2026:

| Component                      | Key Cutoff                   | Date                                                | What happens                                                    |
| ------------------------------ | ---------------------------- | --------------------------------------------------- | --------------------------------------------------------------- |
| **Heroku Postgres 15**         | Deprecation notices sent     | August 4, 2026                                      | Warning emails begin (`changelog-items/3750`)                   |
| **Heroku Postgres 15**         | New instances disabled       | November 11, 2026                                   | No new PG 15 DBs; forks and followers still allowed             |
| **Heroku Postgres 15**         | Forced upgrades begin        | **January 28, 2027**                                | Heroku forces remaining PG 15 databases onto newer majors       |
| **Heroku Postgres 15**         | End of life (EOL)            | **February 28, 2027**                               | Access restricted and remaining PG 15 databases deleted         |
| **Valkey 7 (Key-Value Store)** | New instances / Forced / EOL | Dec 19, 2026 / Jan 19, 2027 / **February 19, 2027** | Related KV cutoff (`changelog-items/3794`, updated Oct 5, 2026) |
| **Heroku-22 stack**            | Builds blocked               | **May 1, 2027**                                     | Deploys on `heroku-22` stop (`changelog-items/3705`)            |

## Option 1: Upgrade in place on Heroku

If you are staying on Heroku because you rely on Heroku Key-Value Store (Valkey), Private Spaces, or marketplace add-ons, upgrade Postgres on your own schedule before January 28, 2027 rather than waiting for an automated forced upgrade:

- Use Heroku's documented **Direct Upgrade** (`heroku pg:upgrade`) or **Follower Upgrade** paths so you can validate SQL compatibility, extensions, and ORM behavior ahead of cutover.
- Note that Gregale has **no managed Redis or Valkey equivalent**: if your stack depends heavily on Heroku Key-Value Store alongside Postgres 15, keep external Redis/Valkey over HTTPS/TLS (or stay on Heroku and upgrade both before January 19 / January 28, 2027).

## Option 2: Migrate off Heroku Postgres 15 via signed backup URL (no laptop bottlenecks)

When moving to Gregale Managed PostgreSQL (`17` / `18.7`), do **not** run `pg_restore` through `gregale postgres connect --access migration` from a developer laptop:

- `gregale postgres connect --access migration` is blocked from laptops because schema-owning `migration` credentials only reach your app's `release` command.
- Runtime `read_write` logins cannot `CREATE TABLE` in schema `public` (`permission denied for schema public`).

Instead, let Heroku dump Postgres on its own infrastructure, expose a temporary signed custom-format URL (`heroku pg:backups:url`), and have Gregale's pre-traffic release task stream and restore it server-side:

### 1. Capture the Heroku PGBackups dump (recommended: stop writes first)

```sh
# Optional but recommended for consistency (Heroku's docs do not require stopping writes)
heroku maintenance:on --app my-heroku-app

heroku pg:backups:capture --app my-heroku-app
heroku pg:backups:url --app my-heroku-app
```

Per Heroku Dev Center docs, `heroku pg:backups:url` returns a public signed `pg_dump` custom-format URL that **expires after 60 minutes**. PGBackups supports moderately loaded databases up to **20 GB** (larger instances require Heroku Logical Backups, and PGBackups is not supported on Heroku Postgres Advanced).

### 2. Provision Gregale Postgres and bind both credentials

```sh
gregale postgres create my-db --postgres-major 18 --region us-east-2
gregale postgres attach my-db my-api --env DATABASE_URL --access read_write
gregale postgres attach my-db my-api --env MIGRATION_DATABASE_URL --access migration
gregale env set --app my-api DUMP_URL="https://..."   # keep secret out of git
```

### 3. Restore inside your release command (`Dockerfile` + `Procfile` + `release.sh`)

Gregale's default Node source images do not include `pg_restore` or `curl`, so run the release container from an image with `postgresql18-client` and `curl`:

```dockerfile
FROM node:22-alpine
RUN (apk add --no-cache postgresql18-client || apk add --no-cache postgresql17-client) && apk add --no-cache curl
WORKDIR /app
COPY . .
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.js"]
```

```procfile
web: node server.js
release: sh release.sh
```

```sh
#!/bin/sh
set -eu
[ -n "${MIGRATION_DATABASE_URL:-}" ] || exit 0
n=$(psql "$MIGRATION_DATABASE_URL" -X -At -c "select count(*) from pg_tables where schemaname = 'public'")
if [ "$n" = "0" ]; then
  curl -fsS -o /tmp/db.dump "$DUMP_URL"
  pg_restore --no-owner --no-acl -d "$MIGRATION_DATABASE_URL" /tmp/db.dump
  rm -f /tmp/db.dump
fi
```

Checking `tables_before = 0` keeps subsequent deploys idempotent—once restored, future deploys run your normal ORM migrations against `MIGRATION_DATABASE_URL` while the serving container uses the non-owner `read_write` `DATABASE_URL`. Once traffic shifts cleanly, remove `DUMP_URL` and rotate credentials.

## Verified on Gregale, December 4, 2026 (`241 MB`, `1.1M` rows)

Because Heroku disabled new Postgres 15 provisioning on November 11, 2026, this test used a managed **PostgreSQL `15.20`** source database (`100,000` users, `1,000,000` orders, `241 MB`, extensions `citext`, `pg_trgm`, `pgcrypto`, enum `pending,paid,shipped,refunded`, identity + `bigserial` sequences, a `25,000`-row view, and `7` indexes including a trigram GIN index) restored into managed **PostgreSQL `18.7`** in `us-east-2` with CLI `v0.1.18-rc.391`:

| Phase                                               | Timing / Metric              | Observed result                                                                                                                                                                                                                               |
| --------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dump (`pg_dump -Fc --no-owner --no-acl`)**        | `6s` (`39,915,512` bytes)    | Clean custom-format compressed dump                                                                                                                                                                                                           |
| **Download (`curl -fsS` inside release container)** | `3s`                         | Pulled signed HTTPS object directly to `/tmp/db.dump`                                                                                                                                                                                         |
| **`pg_restore --no-owner --no-acl`**                | `8s` (`exit 0`, zero stderr) | Total release task duration: **`13.2s`** (`tables_before=0`)                                                                                                                                                                                  |
| **Data, hashes & sequence verification**            | Exact match                  | `users=100,000`, `orders=1,000,000`, `view_rows=25,000`, `cents=49,999,500,000`, `email_hash=-41310516966`, `meta_hash=727284198396`, all `7` indexes intact; extensions upgraded (`citext 1.6 -> 1.8`, `pgcrypto 1.3 -> 1.4`, `pg_trgm 1.6`) |
| **Serving runtime (`read_write` pooled login)**     | Clean continuation           | Read all `1,000,000` orders, queried view, matched `citext` case-insensitively, and inserted `users.id = 100001` & `orders.id = 1000001`                                                                                                      |

**Not tested in this run:** A live Heroku database or live Heroku backup URL, databases larger than `241 MB`, and parallel restore (`pg_restore --jobs`).

## Pricing & Limits

- **Paid plans required:** Managed PostgreSQL starts on **Hobby (`$10`/mo: `5` apps, `1` managed DB with `1 GiB` storage, `25 CU-hours`/mo, `7`-day PITR)**, **Pro (`$30`/mo: `3` DBs, `5 GiB`, `75 CU-hours`)**, and **Scale (`$99`/mo: `10` DBs, `20 GiB`, `200 CU-hours`)**; Gregale Free includes no managed database.
- **Soft-delete database slots:** A soft-deleted database counts toward your plan's database limit for `7` days until permanently purged—leave headroom when cloning or migrating side by side.
- **No managed Redis / single region:** Gregale has no managed Redis/Valkey equivalent and runs in a single region today (Beauharnois, Canada).
- **20 GB PGBackups ceiling:** Databases larger than `20 GB` or running on Heroku Postgres Advanced cannot use `heroku pg:backups:url`; use Heroku Logical Backups or `pg_dump` from a bastion.

See [Migrate from Heroku](/docs/migrate-from-heroku), [Separate Postgres migration role vs app role](/articles/postgres-separate-migration-role-vs-app-role), [Roll back code and Postgres together](/articles/rollback-code-and-database), and [Heroku alternatives](/articles/heroku-alternatives).

## Sources

Heroku deprecation, PGBackups, and upgrade rules checked December 9, 2026: [Heroku Dev Center Changelog #3750 (Postgres 15 EOL)](https://devcenter.heroku.com/changelog-items/3750), [#3794 (Valkey 7)](https://devcenter.heroku.com/changelog-items/3794), [#3705 (Heroku-22)](https://devcenter.heroku.com/changelog-items/3705), and [Heroku PGBackups](https://devcenter.heroku.com/articles/heroku-postgres-backups). Gregale specs: [Migrate from Heroku](/docs/migrate-from-heroku), [Managed PostgreSQL](/docs/postgres), [Gregale pricing](/pricing), and the verified December 4, 2026 production run (`241 MB` PG `15.20` -> PG `18.7`).
