# Migrate from DigitalOcean App Platform

A DigitalOcean App Platform web service or worker usually moves to Gregale without code changes: both deploy from Git repositories or Dockerfiles, listen on a port, and read configuration from environment variables. Gregale does not read `.do/app.yaml`. This page maps the App Spec's fields to `gregale.yaml` and Compose, then walks through a rehearsal, the switch and the way back.

The order that keeps downtime short: deploy to Gregale and restore a copy of the database while App Platform keeps serving, test on the app's `gregale.app` address, then turn on App Platform's maintenance mode, copy the database once more and move DNS.

## How DigitalOcean App Platform maps to Gregale

| DigitalOcean App Platform | Gregale |
| --- | --- |
| App / `services` component | App, deployed with `gregale deploy` |
| Container instance | Firecracker microVM per instance. Idle apps pause after ~1s and park at $0 compute ([Scale to zero](/docs/scale-to-zero)). |
| Buildpacks (`environment_slug`) | Source builds detect Node, Bun, Python, and Go ([Deploy a web framework](/docs/frameworks)) |
| `dockerfile_path` | Your `Dockerfile` ([Container compatibility](/docs/container-compatibility)) |
| `http_port` | `PORT` set by Gregale; pin a fixed port with `hosting.port` in `gregale.yaml` |
| `health_check.http_path` | `hosting.health` in `gregale.yaml` ([Deployment overrides](/docs/deploy-overrides)) |
| Public `ondigitalocean.app` address | `access: public` in `gregale.yaml`. On Hobby and above a new app asks for a Gregale API key until you set it. |
| `jobs` (`kind: PRE_DEPLOY`) | Release command: `release.command` in `gregale.yaml` ([Releases that change the database](/docs/releases#releases-that-change-the-database)) |
| `jobs` (`kind: SCHEDULED`) | [Crons](/docs/crons), which send a `POST` to a path on your app, or scheduled [Jobs](/docs/jobs) |
| `jobs` (`kind: POST_DEPLOY`) | No automatic equivalent: run the step from your CI after `gregale deploy --wait` succeeds |
| `workers` component | Background worker service in a [project](/docs/multi-service): a Compose service without `ports:` runs all the time |
| App-level and component `envs` | [Secrets](/docs/secrets) (`gregale env set`) and [environment variables](/docs/env) |
| Internal service routing | Project services call each other by name: `http://api.internal:10081` |
| DigitalOcean Managed PostgreSQL | [Managed PostgreSQL](/docs/postgres), bound as `DATABASE_URL` |
| Managed Valkey | A [Redis-compatible cache](/docs/redis) (beta, Hobby and up, 512 MB at most), bound as `REDIS_URL` |
| DigitalOcean Spaces | [Object storage](/docs/object-storage) (S3-compatible) or keep Spaces over HTTPS |
| Custom domains | [Custom domains](/docs/custom-domains) |
| `doctl apps logs` | `gregale logs my-api` ([Logs](/docs/logs)) |
| Rolling deployment, rollback | Automatic canary [rollouts](/docs/rollouts) (1% → 10% → 50% → 100% with automatic 5xx rollback) and `gregale rollback my-api --to v41` |
| Billing alerts | Hard monthly spend caps on every paid plan ([Cost controls](/docs/cost-controls)) |

## Translate .do/app.yaml

An App Spec like this:

```yaml
# .do/app.yaml
name: my-api
services:
  - name: web
    environment_slug: python
    run_command: gunicorn app:app
    http_port: 8000
    health_check:
      http_path: /healthz
jobs:
  - name: migrate
    kind: PRE_DEPLOY
    run_command: python manage.py migrate
```

becomes:

```yaml
# gregale.yaml
access: public
hosting:
  start: gunicorn app:app --bind 0.0.0.0:$PORT
  health: /healthz
release:
  command: python manage.py migrate
```

Name the address and the port in the start command. If the port is fixed in your code, set `hosting.port: 8000` instead. Check what Gregale detects, from the repository root:

```bash
gregale deploy --dry-run
```

## Copy the configuration

App Platform keeps variables in two places: on the app, shared by every component, and on each component. Export both from the live spec, one quoted value per line:

```bash
doctl apps list
doctl apps spec get APP_ID --format json > spec.json

jq -r '[.envs, .services[]?.envs] | map(. // []) | add[]
       | select(.type != "SECRET" and .value != null and .key != "DATABASE_URL")
       | "\(.key)=\(.value|@json)"' spec.json > do.env
```

Gregale reads the file the way dotenv does, so multi-line values, quotes and `#` arrive intact. Two kinds of lines need your attention:

- **Encrypted variables.** The spec holds only an `EV[...]` string for them, which nobody but App Platform can decrypt. List their names and take the values from your password manager or the service that issued them. The app's console also shows them, with `printenv NAME`.

  ```bash
  jq -r '[.envs, .services[]?.envs] | map(. // []) | add[]
         | select(.type == "SECRET") | .key' spec.json
  ```

- **Bindable variables.** Values such as `${APP_URL}` or `${db.HOSTNAME}` are filled in by App Platform at run time. Replace each with a real value or remove it:

  ```bash
  grep -n '\${' do.env
  ```

## Create the app and its database

```bash
gregale deploy --create-only --name my-api
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

The second command creates `my-api-postgres` and binds it twice: `DATABASE_URL` for the running app and `MIGRATION_DATABASE_URL` for its release command. Only the second one can change the schema, so point your migrations at it ([Run database migrations on deploy](/docs/postgres-migrations)).

New DigitalOcean clusters [run PostgreSQL 18 by default](https://docs.digitalocean.com/products/databases/postgresql/details/limits/), and Gregale creates 16 unless you say otherwise. A database can't move to an older version, so ask for 18.

## Copy the database

A managed cluster accepts connections only from its trusted sources, if you set any. Add your own address under the cluster's **Network Access** settings, then dump through the direct connection. That is port `25060`; a connection pool uses another port, and `pg_dump` needs the direct one:

```bash
pg_dump "postgres://doadmin:PASSWORD@HOST:25060/defaultdb?sslmode=require" \
  -Fc --no-owner --no-acl -f app.dump
```

Restore the file with the import app from [Move an existing PostgreSQL database](/docs/postgres-import). Its release command runs `pg_restore`, because a release command is the only place that receives a login allowed to create tables. The guide shows how to upload the dump to a private bucket and hand over a signed link. The import runs in one transaction and prints each table's row count to compare.

**A development database** accepts connections [only from its app](https://docs.digitalocean.com/products/app-platform/how-to/manage-databases/), so `pg_dump` on your laptop can't reach it. Convert it to a managed cluster first (App → Settings → the database → **Convert to a Managed Database**), then dump that one. Destroying the app also destroys its development databases.

**Keeping the cluster for now?** Put its address in `do.env` as `DATABASE_URL` and open the port with `gregale app egress-ports add my-api 25060` (Pro and Scale). Trusted sources need a fixed address on our side as well: a [static egress IP](/docs/static-egress-ip), which the Scale plan includes. Every query then crosses the internet, so treat it as a stopover.

## Deploy and test

```bash
gregale deploy --name my-api --secrets-file do.env --wait
rm do.env spec.json
```

The values are sealed before the first deployment starts. Open the printed address, sign in, create a record and read it back. If the deploy fails:

```bash
gregale app health my-api --errors
gregale logs my-api
```

## Several components, schedules and Spaces

- **Services and workers.** Turn the `services` and `workers` sections into one Compose file and deploy it with `gregale deploy` ([Multi-service apps](/docs/multi-service)). App-level `envs` become variables on each service that needs them.
- **Routes.** An App Spec can send `/api` to one component and `/` to another under one hostname. On Gregale each public service has its own address, so give the API its own subdomain, or let the web service forward those paths.
- **Static sites.** A `static_sites` component has no direct match: serve the build folder from your web service, or from a small web server in a `Dockerfile`.
- **Scheduled jobs.** A command becomes a route your app protects, called by a [cron](/docs/crons). A run has 30 seconds. Longer work belongs in a worker or a scheduled [job](/docs/jobs).
- **Spaces.** Your bucket works as before over HTTPS, so you can leave it. To move it, copy the objects with any S3 tool into a Gregale [bucket](/docs/object-storage).

## Switch traffic

A day before, lower your DNS record's TTL to 60 seconds. Then add the domain and publish the `TXT` record it prints, which proves ownership and moves no traffic:

```bash
gregale domain create --app my-api --domain api.example.com
```

On the day:

1. **Stop writes on App Platform.** Add [maintenance mode](https://docs.digitalocean.com/products/app-platform/reference/app-spec/) to a copy of the spec and apply it. Remove the worker and scheduled components in the same edit, since maintenance mode covers visitors only:

   ```bash
   doctl apps spec get APP_ID > before.yaml   # keep this for the way back
   cp before.yaml maintenance.yaml            # then add the two lines below
   doctl apps update APP_ID --spec maintenance.yaml
   ```

   ```yaml
   maintenance:
     enabled: true
   ```

2. **Make the final copy.** Take a fresh dump and import it over the rehearsal copy with `REPLACE=yes` ([final copy](/docs/postgres-import#6-make-the-final-copy)).
3. **Move DNS** from the `ondigitalocean.app` target to the one Gregale printed, then wait for the certificate:

   ```bash
   gregale domain verify api.example.com --wait --timeout 10m
   ```

4. **Check the real hostname:** a page, a sign-in, a write. Then create the crons and start the workers.

A domain whose nameservers point at DigitalOcean can stay there: only the app's own record changes.

## The way back

Until people write to the new database, going back is quick: apply `before.yaml` with `doctl apps update` and point DNS at App Platform again. After that, new rows exist only on Gregale, and returning means copying the database the other way.

After a week, delete the app. [That leaves a managed database cluster running](https://docs.digitalocean.com/products/app-platform/how-to/destroy-app/), and Spaces and registries have their own bills too, so remove each one you no longer need. Delete the import app as the [import guide](/docs/postgres-import#7-remove-the-import-app) shows.

_DigitalOcean's App Spec, commands and versions were checked in its docs on December 25, 2026. We tested the import with synthetic databases, not with a live DigitalOcean cluster._
