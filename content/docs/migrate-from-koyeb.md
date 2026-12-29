# Migrate from Koyeb

A Koyeb app usually moves to Gregale without code changes: both run standard Dockerfiles or Git source builds in microVMs, set `PORT`, and configure services through environment variables. `koyeb.yaml` and Koyeb service definitions do not carry over. This page maps Koyeb's pieces to Gregale, then walks through a rehearsal, the switch and the way back.

The order that keeps downtime short: deploy to Gregale and restore a copy of the database while Koyeb keeps serving, test on the app's `gregale.app` address, then pause the Koyeb services, copy the database once more and move DNS.

## How Koyeb maps to Gregale

| Koyeb | Gregale |
| --- | --- |
| App / Service | App, deployed with `gregale deploy` |
| Instance | Firecracker microVM per instance ([Scale to zero](/docs/scale-to-zero)) |
| Light Sleep / Deep Sleep idle timers | Idle instances pause in memory ~1s after the last request, then park as a snapshot. There is no timer to tune. |
| `min_scale: 1+` | `gregale app scale my-api --min 1` (Pro and Scale) |
| Git builder / Buildpack | Source builds for Node, Bun, Python, and Go ([Deploy a web framework](/docs/frameworks)) |
| `Dockerfile` / prebuilt image | `Dockerfile` or `gregale deploy --image ...` ([Container compatibility](/docs/container-compatibility)) |
| Health check path | `hosting.health` in `gregale.yaml` ([Deployment overrides](/docs/deploy-overrides)) |
| Public `koyeb.app` address | `access: public` in `gregale.yaml`. On Hobby and above a new app asks for a Gregale API key until you set it. |
| Private mesh (`*.koyeb.internal`) | Services in a [project](/docs/multi-service) reach each other at `http://<service>.internal:10081` |
| Workers (no public ports) | A Compose service without `ports:` in a [project](/docs/multi-service), which runs all the time |
| Environment variables and Secrets | [Secrets](/docs/secrets) (`gregale env set`) and [environment variables](/docs/env) |
| Koyeb Managed Postgres | [Managed PostgreSQL](/docs/postgres), bound as `DATABASE_URL` |
| Persistent Volumes | No local persistent disk: keep state in [managed PostgreSQL](/docs/postgres) or [object storage](/docs/object-storage) |
| Regions | Apps run in one region today, in Canada |
| GPU instances | No equivalent: keep GPU work where it is and call it over HTTPS |
| WebSockets | `--websocket-enabled` on your app, or [managed realtime](/docs/realtime) (beta), which holds connections while the app is parked |
| GitHub branch previews | [Preview environments](/docs/preview-environments) for every pull request |
| Custom domains | [Custom domains](/docs/custom-domains) |
| `koyeb service logs` | `gregale logs my-api` ([Logs](/docs/logs)) |
| Redeploy a previous version | Automatic canary [rollouts](/docs/rollouts) (1% → 10% → 50% → 100% with automatic 5xx rollback) and `gregale rollback my-api --to v41` |
| Budget limits | Hard monthly spend caps on every paid plan ([Cost controls](/docs/cost-controls)) |

## Translate the service settings

Koyeb keeps a service's port, health check and commands in its control panel, in `koyeb.yaml` or in your CLI commands. Read the current values from the latest deployment, which holds the full definition:

```bash
koyeb service list --app my-app
DEPLOYMENT=$(koyeb service get my-service --app my-app -o json | jq -r .latest_deployment_id)
koyeb deployment get "$DEPLOYMENT" -o json > deployment.json
jq '.definition | {ports, routes, health_checks, scalings, docker, git}' deployment.json
```

The service itself (`koyeb service describe`) prints only its ID and status in JSON, not its settings.

Then write the ones that matter into `gregale.yaml` at your repository root:

```yaml
# gregale.yaml
access: public
hosting:
  port: 8000
  health: /healthz
release:
  command: alembic upgrade head
```

Leave out `hosting.port` if your app reads `PORT` and binds `0.0.0.0`. A migration that ran inside the start command on Koyeb belongs in `release.command`: it then runs once per deploy, before the new version receives traffic, and not on every wake.

Check what Gregale detects, from the repository root:

```bash
gregale deploy --dry-run
```

## Copy the configuration

The same `deployment.json` contains the variables. Write one quoted value per line and leave out what Koyeb sets itself:

```bash
jq -r '.definition.env[]?
       | select(.value != null and .value != "" and .key != "DATABASE_URL")
       | select(.key | startswith("KOYEB_") | not)
       | "\(.key)=\(.value|@json)"' deployment.json > koyeb.env
```

Gregale reads the file the way dotenv does, so multi-line values, quotes and `#` arrive intact. Look for two things the export can't give you:

- **Secrets.** A service refers to a Koyeb Secret by name, so the value is missing. List the names, copy each value from the control panel, and add it to the file:

  ```bash
  jq -r '.definition.env[]?
         | select(.secret != null) | "\(.key) from \(.secret)"' deployment.json
  ```

- **References.** Values can contain `{{ KOYEB_PUBLIC_DOMAIN }}` or `{{ secret.NAME }}`, which Koyeb replaces at run time. Find them with `grep -n '{{' koyeb.env` and write the real value, such as your own domain.

Search your code for `KOYEB_` as well. Allowed-host lists and callback addresses often read `KOYEB_PUBLIC_DOMAIN`.

## Create the app and its database

```bash
gregale deploy --create-only --name my-api
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

The second command creates `my-api-postgres` and binds it twice: `DATABASE_URL` for the running app and `MIGRATION_DATABASE_URL` for its release command. Only the second one can change the schema, so point your migrations at it ([Run database migrations on deploy](/docs/postgres-migrations)).

Koyeb offers [PostgreSQL 14 to 17](https://www.koyeb.com/docs/databases), so 18 accepts a copy of any of them.

If you had already created the database without `--with-migrations`, add the second login yourself. The command returns early, so deploy only when the list shows the binding as `ready`:

```bash
gregale postgres attach my-api-postgres my-api \
  --access migration --env MIGRATION_DATABASE_URL
gregale postgres bindings list my-api-postgres
```

## Copy the database

Copy the connection string from the database's **Connection Details** tab. A Koyeb database sleeps after five idle minutes and wakes at the first query, so the first connection takes a little longer:

```bash
pg_dump "$KOYEB_DATABASE_URL" -Fc --no-owner --no-acl -f app.dump
```

Restore the file with the import app from [Move an existing PostgreSQL database](/docs/postgres-import). Its release command runs `pg_restore`, because a release command is the only place that receives a login allowed to create tables. The guide shows how to upload the dump to a private bucket and hand over a signed link.

On Pro and Scale you can skip the file and copy straight from Koyeb, which listens on PostgreSQL's usual port:

```bash
# in the unpacked import folder, outside your repository
gregale deploy --create-only --name my-api-import
gregale app egress-ports add my-api-import 5432
gregale env set --app my-api-import OLD_DATABASE_URL="$KOYEB_DATABASE_URL"
gregale deploy --name my-api-import --wait
```

Either way the import runs in one transaction and prints each table's row count. Compare it with Koyeb's before you go on.

**Not moving the database yet?** Put its connection string in `koyeb.env` as `DATABASE_URL` and open the port on the app itself with `gregale app egress-ports add my-api 5432` (Pro and Scale). Every query then crosses the internet, so treat it as a stopover.

## Deploy and test

```bash
gregale deploy --name my-api --secrets-file koyeb.env --wait
rm koyeb.env deployment.json
```

The values are sealed before the first deployment starts. If you deploy an image from a private registry, store its pull credentials with `gregale registry set` first ([Registry credentials](/docs/registry-credentials)) and pass `--image` to the deploy; an image deploy reads no `gregale.yaml` from a repository, so open that app with `gregale app update my-api --no-require-authn`.

Open the printed address, sign in, create a record and read it back. If the deploy fails:

```bash
gregale app health my-api --errors
gregale logs my-api
```

## Several services, workers and volumes

- **Services that call each other.** Put them in one Compose [project](/docs/multi-service) and replace `<service>.<app>.koyeb.internal` with `http://<service>.internal:10081`.
- **Path routes.** A Koyeb app can send `/api` to one service and `/` to another under one domain. On Gregale each public service has its own address, so use a subdomain for the API, or let the web service forward those paths.
- **Workers.** A Compose service without `ports:` runs all the time.
- **Scheduled work.** A loop or an external scheduler becomes a [cron](/docs/crons), which sends a `POST` to a path on your app and allows 30 seconds, or a scheduled [job](/docs/jobs).
- **Volumes.** Copy the files to [object storage](/docs/object-storage) before the switch and read them from there. A disk on Gregale starts empty after a new deployment.

## Switch traffic

A day before, lower your DNS record's TTL to 60 seconds. Then add the domain and publish the `TXT` record it prints, which proves ownership and moves no traffic:

```bash
gregale domain create --app my-api --domain api.example.com
```

On the day:

1. **Stop writes on Koyeb.** A paused service receives no traffic and does no work. Pause the web service and every worker:

   ```bash
   koyeb service pause my-service --app my-app
   koyeb service pause my-worker --app my-app
   ```

2. **Make the final copy.** Take a fresh dump and import it over the rehearsal copy with `REPLACE=yes` ([final copy](/docs/postgres-import#6-make-the-final-copy)). Leave the database service running until this is done.
3. **Move DNS** from Koyeb's target to the one Gregale printed, then wait for the certificate:

   ```bash
   gregale domain verify api.example.com --wait --timeout 10m
   ```

4. **Check the real hostname:** a page, a sign-in, a write. Then create the crons and start the workers.

## The way back

Until people write to the new database, going back is quick: run `koyeb service resume` for each service and point DNS at Koyeb again. Resuming deploys the latest configuration, so don't edit the paused services. After that, new rows exist only on Gregale, and returning means copying the database the other way.

After a week, delete the services, the database service and any volumes; a sleeping database still pays for storage. Delete the import app as the [import guide](/docs/postgres-import#7-remove-the-import-app) shows.

_Koyeb's commands, versions and sleep behavior were checked in its docs on December 25, 2026. We tested the import with synthetic databases, not with a live Koyeb database._
