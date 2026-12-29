# Migrate from Northflank

A Northflank combined service, deployment service, or Dockerfile app usually moves to Gregale without code changes: Gregale builds from your Git repository or deploys your OCI image (`gregale deploy --image ...`), sets `PORT`, and passes secrets as environment variables. Northflank templates and pipelines do not carry over. This page maps them to Gregale, then walks through a rehearsal, the switch and the way back.

The order that keeps downtime short: deploy to Gregale and restore a copy of the database while Northflank keeps serving, test on the app's `gregale.app` address, then scale the Northflank services to zero, copy the database once more and move DNS.

## How Northflank maps to Gregale

| Northflank | Gregale |
| --- | --- |
| Project | [Project](/docs/multi-service) (multi-service Compose / workspace deploy) |
| Combined / Deployment service | App, deployed with `gregale deploy` |
| Container runtime | Firecracker microVM per instance ([Container compatibility](/docs/container-compatibility)) |
| Buildpack / Dockerfile build | Source builds for Node, Bun, Python, Go ([Deploy a web framework](/docs/frameworks)) or your `Dockerfile` |
| External Docker registry image | `gregale deploy --image ...` with `gregale registry set` ([Registry credentials](/docs/registry-credentials)) |
| Health probes (HTTP startup / liveness) | `hosting.health` and `hosting.readiness_probe` in `gregale.yaml` ([Deployment overrides](/docs/deploy-overrides)) |
| Public port with a `code.run` address | `access: public` in `gregale.yaml`. On Hobby and above a new app asks for a Gregale API key until you set it. |
| Always-on containers and autoscaling | Idle apps pause after ~1s and scale to zero ([Scale to zero](/docs/scale-to-zero)); hold minimum instances with `gregale app scale my-api --min 1` (Pro and Scale) |
| Private service DNS | Project services call each other at `http://<service>.internal:10081` ([Multi-service apps](/docs/multi-service)) |
| Background worker / private deployment | Compose service without `ports:` in a [project](/docs/multi-service) |
| Manual / Cron Job | [Jobs](/docs/jobs) (`gregale job create --image ... --schedule ...`) or [Crons](/docs/crons), which send a `POST` to a path on your app |
| Secret group / runtime variables | [Secrets](/docs/secrets) (`gregale env set`) and [environment variables](/docs/env) |
| PostgreSQL addon | [Managed PostgreSQL](/docs/postgres), bound as `DATABASE_URL` |
| Redis addon | A [Redis-compatible cache](/docs/redis) (beta, Hobby and up, 512 MB at most), bound as `REDIS_URL` |
| MongoDB, MySQL and other addons | No equivalent: keep them where they are, or move to a hosted service |
| MinIO addon | [Object storage](/docs/object-storage) (S3-compatible) |
| Persistent volume | No local persistent disk: move state to [managed PostgreSQL](/docs/postgres) or [object storage](/docs/object-storage) |
| Release flow / manual rollback | Automatic canary [rollouts](/docs/rollouts) (1% → 10% → 50% → 100% with automatic 5xx rollback) and `gregale rollback my-api --to v41` |
| Bring your own cloud | Gregale runs the hosts; apps run in one region today, in Canada |
| Custom domains | [Custom domains](/docs/custom-domains) |
| Service logs | `gregale logs my-api` ([Logs](/docs/logs)) |
| Spend alerts | Hard monthly spend caps on every paid plan ([Cost controls](/docs/cost-controls)) |

## Translate services, images, and jobs

If your Northflank service overrides its entrypoint, sets a custom port, or runs a migration job before traffic, put those settings in `gregale.yaml`:

```yaml
# gregale.yaml
access: public
hosting:
  port: 8080
  health: /healthz
release:
  command: npm run migrate
```

Leave out `hosting.port` if your app reads `PORT` and binds `0.0.0.0`. Check what Gregale detects, from the repository root:

```bash
gregale deploy --dry-run
```

If Northflank deploys an image from a private registry (GHCR, Docker Hub, ECR, GAR, ACR), create the app, store the registry's credentials and check the image before you deploy it ([Registry credentials](/docs/registry-credentials)):

```bash
gregale deploy --create-only --name my-api
printf '%s\n' "$REGISTRY_TOKEN" | gregale registry set --app my-api --registry ghcr.io --user "$GITHUB_ACTOR" --password-stdin
gregale deploy check --image ghcr.io/acme/api@sha256:<digest>
```

An image deploy reads no `gregale.yaml` from a repository. Open such an app with `gregale app update my-api --no-require-authn`.

## Copy the configuration

A service's variables come from up to three places on Northflank, and a value set on the service wins over the same name in a group:

1. the service's own **Environment** page,
2. **secret groups** that apply to the service,
3. **addons** linked to a secret group, which add names such as `POSTGRES_URI`.

Open each editor, switch it to the **ENV** format and copy the text into one file, `northflank.env`, groups first and the service's own values last. Then clean it up:

```bash
grep -n '\${' northflank.env      # references to other variables: write the real value
grep -nE '^(NF_|POSTGRES_|REDIS_)' northflank.env   # platform and addon values: remove
cut -d= -f1 northflank.env | sort | uniq -d         # names that appear twice
```

Gregale reads the file the way dotenv does. Put quotes around a value that contains ` #`, and write line breaks in a key as `\n` inside double quotes:

```text
SIGNING_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
```

Your code may read `POSTGRES_URI`, while Gregale sets `DATABASE_URL`. Reading either one, as in `process.env.DATABASE_URL ?? process.env.POSTGRES_URI`, lets the same version run on both hosts during the move.

## Create the app and its database

```bash
gregale deploy --create-only --name my-api
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

The second command creates `my-api-postgres` and binds it twice: `DATABASE_URL` for the running app and `MIGRATION_DATABASE_URL` for its release command. Only the second one can change the schema, so point your migrations at it ([Run database migrations on deploy](/docs/postgres-migrations)).

Northflank offers [PostgreSQL 12 to 18](https://northflank.com/docs/v1/application/databases-and-persistence/deploy-databases-on-northflank/deploy-postgresql-on-northflank), and 18 accepts a copy of any of them.

## Copy the database

An addon is private by default, and you don't have to expose it. Northflank's CLI forwards it to your laptop. It needs `sudo`, because it writes the addon's hostname to your hosts file so that the connection string from the addon's page works unchanged:

```bash
sudo northflank forward addon --projectId my-project --addonId my-postgres
```

Leave it running and dump in a second terminal:

```bash
pg_dump "$NORTHFLANK_POSTGRES_URI" -Fc --no-owner --no-acl -f app.dump
```

Take the dump yourself instead of using an addon backup. Snapshots can't be downloaded, and a native backup arrives as a compressed file that the import below doesn't read.

Restore the file with the import app from [Move an existing PostgreSQL database](/docs/postgres-import). Its release command runs `pg_restore`, because a release command is the only place that receives a login allowed to create tables. The guide shows how to upload the dump to a private bucket and hand over a signed link. The import runs in one transaction and prints each table's row count to compare.

**Keeping an addon for now?** On the addon's settings page turn on **Deploy with TLS** and make it [publicly accessible](https://northflank.com/docs/v1/application/databases-and-persistence/access-a-database). Copy the external connection string and open its port, which is part of that string, on Gregale (Pro and Scale):

```bash
gregale app egress-ports add my-api PORT
```

This is the usual route for MongoDB and MySQL, and a stopover for PostgreSQL and Redis: every query crosses the internet.

## Deploy and test

```bash
gregale deploy --name my-api --secrets-file northflank.env --wait
rm northflank.env
```

Or deploy the image Northflank runs:

```bash
gregale deploy --name my-api --image ghcr.io/acme/api@sha256:<digest> \
  --secrets-file northflank.env --wait
rm northflank.env
```

The values are sealed before the first deployment starts. Open the printed address, sign in, create a record and read it back. If the deploy fails:

```bash
gregale app health my-api --errors
gregale logs my-api
```

## Multi-service projects and scheduled jobs

- **Several services.** Put your API, internal services, and background workers into one Compose file and deploy it with `gregale deploy` ([Multi-service apps](/docs/multi-service)). Replace Northflank's private hostnames with `http://<service>.internal:10081`.
- **Private TCP or UDP ports** between your own services: project services call each other over HTTP, so check anything that speaks another protocol before you plan the move.
- **Cron jobs.** A short task becomes a route your app protects, called by a [cron](/docs/crons), which allows 30 seconds. Longer work keeps its container as a scheduled [job](/docs/jobs) (`gregale job create nightly --image ... --schedule "0 3 * * *"`).
- **Volumes.** Copy the files to [object storage](/docs/object-storage) before the switch and read them from there.

## Switch traffic

A day before, lower your DNS record's TTL to 60 seconds. Then add the domain and publish the `TXT` record it prints, which proves ownership and moves no traffic:

```bash
gregale domain create --app my-api --domain api.example.com
```

On the day:

1. **Stop writes on Northflank.** [Scale each service to 0 instances](https://northflank.com/docs/v1/application/scale/scale-instances), workers included, and suspend the cron jobs. Turn off continuous deployment as well, so a push doesn't change what you would go back to. Leave the addon running.
2. **Make the final copy.** Take a fresh dump and import it over the rehearsal copy with `REPLACE=yes` ([final copy](/docs/postgres-import#6-make-the-final-copy)).
3. **Move DNS** from Northflank's target to the one Gregale printed, then wait for the certificate:

   ```bash
   gregale domain verify api.example.com --wait --timeout 10m
   ```

4. **Check the real hostname:** a page, a sign-in, a write. Then create the crons and start the workers.

## The way back

Until people write to the new database, going back is quick: scale the Northflank services up again and point DNS back. After that, new rows exist only on Gregale, and returning means copying the database the other way.

After a week, delete the services, addons and volumes; an addon keeps running and costing money when no service uses it. Delete the import app as the [import guide](/docs/postgres-import#7-remove-the-import-app) shows.

_Northflank's commands, versions and backup formats were checked in its docs on December 25, 2026. We tested the import with synthetic databases, not with a live Northflank addon._
