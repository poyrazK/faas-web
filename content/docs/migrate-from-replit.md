# Migrate from Replit

An app or API built in Replit moves to Gregale once its code lives in a Git repository or a clean local folder: Gregale builds Node, Bun, Python, and Go from source, or runs a `Dockerfile`. `.replit` and `replit.nix` settings do not carry over. This page maps Replit's pieces to Gregale, prepares the code, then walks through a rehearsal, the switch and the way back.

**Don't unpublish the Replit app until everything works.** Unpublishing [deletes the published app, its publish history and its `replit.app` address](https://docs.replit.com/features/publishing/private-deployments), so it can't be undone. This guide stops writes in another way.

## How Replit maps to Gregale

| Replit | Gregale |
| --- | --- |
| Replit App / Workspace | A local or Git repository deployed with `gregale deploy`, or a cloud workspace via `gregale dev` ([Remote dev](/docs/dev)) |
| Autoscale / Reserved VM deployment | Firecracker microVM per instance. Idle apps pause after ~1s and park at $0 compute ([Scale to zero](/docs/scale-to-zero)); hold minimum instances with `gregale app scale my-api --min 1` (Pro and Scale) |
| `.replit` `run` command | Detected from the framework (`package.json`, `requirements.txt`, `pyproject.toml`, `go.mod`) or pinned with `hosting.start` in `gregale.yaml` ([Deployment overrides](/docs/deploy-overrides)) |
| `replit.nix` system packages | A `Dockerfile` that installs them ([Container compatibility](/docs/container-compatibility)) |
| Sharing: Public | `access: public` in `gregale.yaml`. On Hobby and above a new app asks for a Gregale API key until you set it. |
| Replit Secrets | [Secrets](/docs/secrets) (`gregale env set`) and [environment variables](/docs/env) |
| Replit's PostgreSQL database | [Managed PostgreSQL](/docs/postgres), bound as `DATABASE_URL` |
| Replit Key-Value Store / local files | No persistent local disk or Replit database client: keep state in [managed PostgreSQL](/docs/postgres) or [object storage](/docs/object-storage) |
| App Storage | [Object storage](/docs/object-storage) (S3-compatible) |
| Replit Auth | No drop-in replacement: see [Replace Replit-only packages](#replace-replit-only-packages) |
| Scheduled deployments | [Crons](/docs/crons), which send a `POST` to a path on your app, or [Jobs](/docs/jobs) (container schedules) |
| Republish | CLI or Git push deploys with automatic canary [rollouts](/docs/rollouts) (1% → 10% → 50% → 100% with automatic 5xx rollback) and [PR previews](/docs/preview-environments) |
| Replit Agent deployments | Scoped `--agent` keys, human approvals, and `gregale undo` for coding agents ([Use Gregale from coding agents](/docs/agents)) |
| Usage alerts | Hard monthly spend caps on every paid plan ([Cost controls](/docs/cost-controls)) |

## Prepare the repository

Push the Replit project to GitHub from its Git pane, or with `git push`, and clone it. Then make three checks:

1. **Listen on `0.0.0.0` and `PORT`.** Many Replit apps hard-code port 5000 or bind `127.0.0.1`. Read `process.env.PORT` or `os.environ["PORT"]` and bind `0.0.0.0`, or pin the port with `hosting.port` in `gregale.yaml`.
2. **Use a production server.** Replace `next dev`, `flask run`, or `uvicorn --reload` with `next start`, `gunicorn`, or `uvicorn main:app --host 0.0.0.0 --port $PORT`.
3. **List the system packages.** If `replit.nix` installs tools such as `ffmpeg` or a browser, write a small `Dockerfile` that installs them.

### Replace Replit-only packages

Search the code for `replit` and for the variables that exist only there:

```bash
grep -rniE 'replit|REPL_(ID|SLUG|OWNER)' --include='*.js' --include='*.ts' \
  --include='*.tsx' --include='*.py' --include='*.json' --include='*.toml' \
  --exclude-dir=node_modules .
```

| You find | Do this |
| --- | --- |
| `@replit/database`, `replit.db` | Store the entries in a PostgreSQL table with a text key and a `jsonb` value. Export them with a short script while the app still runs on Replit. |
| `@replit/object-storage`, `replit.object_storage` | Use any S3 client with a bucket's `BUCKET_*` variables ([Object storage](/docs/object-storage)). Copy the files before the switch. |
| Replit Auth: `REPL_ID`, `replit.com/oidc`, `X-Replit-User-*` headers | Choose another sign-in method and match people by email address. Plan this first: it is usually the largest part of the move, and everyone signs in again. |
| Vite plugins such as `@replit/vite-plugin-*` | Remove them; they serve Replit's editor. |

Add `gregale.yaml`:

```yaml
# gregale.yaml
access: public
hosting:
  health: /healthz
release:
  command: alembic upgrade head
```

Leave out the `release` part if your app has no migrations. Check what Gregale detects:

```bash
gregale deploy --dry-run
```

## Copy the secrets

Open the **Secrets** pane, choose **Edit as .env** from its menu and copy the text into `replit.env`. Two groups of values are not in that list:

- Secrets you added under **Publishing → Adjust settings** belong to the published app only. Copy them as well, and compare any name that exists in both places.
- Replit sets `REPL_ID`, `REPLIT_DOMAINS` and similar variables itself. Don't copy them.

Remove `DATABASE_URL` and the `PG...` variables, because the new database brings its own:

```bash
grep -vE '^(REPL_|REPLIT_|DATABASE_URL|PG[A-Z]+)' replit.env > gregale.env
rm replit.env
```

Gregale reads the file the way dotenv does, so quoted values arrive without their quotes.

## Create the app and its database

```bash
gregale deploy --create-only --name my-api
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

The second command creates `my-api-postgres` and binds it twice: `DATABASE_URL` for the running app and `MIGRATION_DATABASE_URL` for its release command. Only the second one can change the schema, so point your migrations at it ([Run database migrations on deploy](/docs/postgres-migrations)).

An app built by Replit Agent often has no migration files, because the agent pushed the schema straight to the database, for example with `drizzle-kit push`. The import below copies the schema together with the data, so the app starts either way. Create a first migration from the imported schema before your next change.

## Copy the database

Replit keeps a development and a production database. Only the [production one accepts outside connections](https://docs.replit.com/features/data-and-storage/connection-details), and it holds the data you want: open the **Database** tool, select **Production Database** and copy the connection string from its **Settings** tab.

`pg_dump` needs a direct connection. If the host name contains `-pooler`, remove that part and leave the rest as it is:

```bash
psql "$REPLIT_DATABASE_URL" -Atc 'show server_version'
pg_dump "$REPLIT_DATABASE_URL" -Fc --no-owner --no-acl -f app.dump
```

Your `pg_dump` must be at least as new as the version the first command prints.

Restore the file with the import app from [Move an existing PostgreSQL database](/docs/postgres-import). Its release command runs `pg_restore`, because a release command is the only place that receives a login allowed to create tables. The guide shows how to upload the dump to a private bucket and hand over a signed link. The import runs in one transaction and prints each table's row count to compare.

**Is the data in a SQLite file?** The file is part of the workspace, and a published app has its own copy that is lost when you republish. For Django, [move SQLite rows to PostgreSQL while preserving IDs](/docs/migrate-django-sqlite-to-postgres). On Gregale a local file resets when the app parks ([Scale to zero](/docs/scale-to-zero)), so don't bring the file along.

## Deploy and test

```bash
gregale deploy --name my-api --secrets-file gregale.env --wait
rm gregale.env
```

The values are sealed before the first deployment starts. Open the printed address, sign in, create a record and read it back. If the deploy fails:

```bash
gregale app health my-api --errors
gregale logs my-api
```

You can also deploy a GitHub repository from the browser with the [Deploy button](/deploy) (`/deploy?repo=https://github.com/OWNER/REPO`). If a coding agent drives your deploys, give it a scoped `--agent` key, so destructive actions wait for your approval ([Use Gregale from coding agents](/docs/agents)).

## Switch traffic

If people reach your app at its `replit.app` address, that address can't move. Tell them the new one, and leave a page on Replit that links to it. With your own domain, lower the DNS record's TTL to 60 seconds a day before, then add the domain and publish the `TXT` record it prints, which moves no traffic:

```bash
gregale domain create --app my-api --domain api.example.com
```

On the day:

1. **Stop writes on Replit without unpublishing.** Publish a version that answers every form and API write with a short maintenance message, or set **Sharing** to a private option in the Publishing tool and select **Republish**. Visitors then see Replit's sign-in page. Which private options exist depends on your workspace.
2. **Make the final copy.** Take a fresh dump and import it over the rehearsal copy with `REPLACE=yes` ([final copy](/docs/postgres-import#6-make-the-final-copy)). Copy new files from App Storage too.
3. **Move DNS** from Replit's records to the target Gregale printed. Remove Replit's own `A` and `TXT` records for that name, then wait for the certificate:

   ```bash
   gregale domain verify api.example.com --wait --timeout 10m
   ```

4. **Check the real hostname:** a page, a sign-in, a write. Update callback addresses at your sign-in and payment providers if they contain `replit.app`.

## The way back

Until people write to the new database, going back is quick: set **Sharing** back to public, republish and point DNS at Replit again. After that, new rows exist only on Gregale, and returning means copying the database the other way.

Wait at least a week before you unpublish. Download the repository, the final dump and the stored files first, because unpublishing is permanent. Delete the import app as the [import guide](/docs/postgres-import#7-remove-the-import-app) shows.

_Replit's publishing, secrets and database behavior was checked in its docs on December 25, 2026. We tested the import with synthetic databases, not with a live Replit database._
