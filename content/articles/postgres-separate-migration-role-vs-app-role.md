**If an ORM error says `permission denied for schema public` when your web server boots, do not hand your web process a superuser or table-owner Postgres URL. Bind two credentials instead: a schema-owning `migration` credential injected only into your pre-traffic `release` step (`MIGRATION_DATABASE_URL`), and a non-owner `read_write` credential (`DATABASE_URL`) for the serving container.** Any SQL injection bug or rogue AI-agent query inside the running app is then blocked by PostgreSQL itself (`SQLSTATE 42501: insufficient_privilege`) from altering or dropping tables.

## Why single-credential PaaS Postgres setups stay overprivileged

On most developer PaaS platforms, provisioning a Postgres add-on injects one `DATABASE_URL` tied to the database owner role. Because ORM migrations (`prisma migrate deploy`, `alembic upgrade`, `rails db:migrate`) need DDL (`CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`), that same overprivileged owner credential ends up in every web worker environment variable:

- A single SQLi or unsafe dynamic query inside the web tier can `ALTER` or `DROP` tables.
- Background workers or third-party extensions running in the app process inherit ownership of every table.
- Rotating or auditing schema changes becomes impossible because the runtime app and release migrations share the same Postgres user.

## Dual-binding pattern on Gregale (`DATABASE_URL` vs `MIGRATION_DATABASE_URL`)

On Gregale, attaching one managed PostgreSQL database twice with different `--access` modes enforces role separation at the control plane—the running web microVM **never receives `MIGRATION_DATABASE_URL`**:

```sh
APP=postgres-role-demo
DB="$APP-db"

gregale deploy --name "$APP" --create-only --require-authn
gregale postgres create "$DB" --region us-east-2 --postgres-major 17 --class development --scale-to-zero
gregale postgres attach "$DB" "$APP" --env DATABASE_URL --access read_write
gregale postgres attach "$DB" "$APP" --env MIGRATION_DATABASE_URL --access migration
```

Point your `gregale.yaml` pre-traffic `release.command` at `MIGRATION_DATABASE_URL`:

```yaml
release:
  command: npx prisma migrate deploy # or python /app/migrate.py reading MIGRATION_DATABASE_URL
```

| Execution phase                 | Injected env var         | Access mode                   | What Postgres allows                                   | Verified runtime `ALTER TABLE` result                                                                            |
| ------------------------------- | ------------------------ | ----------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| **Pre-traffic release command** | `MIGRATION_DATABASE_URL` | `migration`                   | Owns schema; creates tables, indexes, enums & runs DDL | Succeeds inside release container                                                                                |
| **Serving app / worker**        | `DATABASE_URL`           | `read_write` (or `read_only`) | `SELECT` / `INSERT` / `UPDATE` / `DELETE` rows only    | Rejected with Postgres **`SQLSTATE 42501`** (`insufficient_privilege`); `MIGRATION_DATABASE_URL` absent from env |

This boundary is verified in [Run Postgres migrations without giving your app schema permissions](/docs/postgres-migration-role-vs-app-role) with the downloadable starter (`/examples/postgres-migration-role-demo.zip`) on managed PostgreSQL 17.

## Narrower custom roles & `--bypass-rls` for self-hosted tools (Beta)

For tools that switch roles per request via `SET ROLE` (such as Windmill's `windmill_user` / `windmill_admin`) or need non-owner group roles without superuser privileges, declare up to `16` custom roles per database (Beta, Hobby `$10`/mo and above):

```sh
gregale postgres roles create my-db app_reader --grant-to read_only --default-for read_only
gregale postgres roles create my-db admin_worker --bypass-rls --member-of app_reader --default-for read_write
```

- **No superuser / `CREATEDB` / `CREATEROLE`:** Custom roles cannot log in directly; `--bypass-rls` is the only elevated attribute supported.
- **Data API / Auth conflict protection:** Because Gregale's Data API and Auth depend on PostgreSQL row-level security, declaring a `--bypass-rls` custom role and enabling Data API/Auth on the same database is rejected (`postgres_bypass_rls_conflict`).

## Limits

- **Paid plans required:** Managed PostgreSQL and custom roles are available on **Hobby (`$10`/mo)**, **Pro (`$30`/mo)**, and **Scale (`$99`/mo)**; Free includes no managed database. Custom PostgreSQL roles (`gregale postgres roles`) are in **Beta**.
- **Row mutations still allowed on `read_write`:** Blocking `ALTER TABLE` / `DROP TABLE` does not block `DELETE` / `UPDATE` on rows that the `read_write` role can write; pair role separation with Row-Level Security (RLS) or `--access read_only` bindings for read replicas/dashboards, and use [coordinated code + Postgres PITR rollbacks](/articles/rollback-code-and-database) for logical recovery.
- **Manual `psql` from a laptop:** Direct laptop access via `gregale postgres connect --access migration` is blocked; schema migrations must run through the app's release command or release container.

## Sources

[Run Postgres migrations without giving your app schema permissions](/docs/postgres-migration-role-vs-app-role), [Custom Postgres roles](/docs/postgres-custom-roles), and [Managed PostgreSQL docs](/docs/postgres).
