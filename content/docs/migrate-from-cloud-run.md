# Migrate from Google Cloud Run

A Google Cloud Run service usually moves to Gregale with the same container image or repository: both run standard Linux `amd64` containers listening on `0.0.0.0` and `PORT`, and pass secrets and configuration via environment variables. IAM service accounts, VPC connectors, and `service.yaml` settings do not carry over. This page maps Cloud Run concepts to Gregale, then walks through a rehearsal, the switch and the way back.

The order that keeps downtime short: deploy the same image to Gregale and restore a copy of the database while Cloud Run keeps serving, test on the app's `gregale.app` address, then disable the Cloud Run service, copy the database once more and move DNS.

## How Google Cloud Run maps to Gregale

| Google Cloud Run | Gregale |
| --- | --- |
| Cloud Run Service | App, deployed with `gregale deploy` |
| Container instance | Firecracker microVM per instance ([Container compatibility](/docs/container-compatibility)) |
| Artifact Registry image | Same container image (`gregale deploy --image ...`), or source build via `gregale deploy` ([Deploy from your repository](/docs/deploy-from-github)) |
| `--port` / `service.yaml` `containerPort` | `PORT` set automatically by Gregale; pin a non-`PORT` listener with `hosting.port` in `gregale.yaml` |
| Startup / liveness HTTP probes | `hosting.health` and `hosting.readiness_probe` in `gregale.yaml` ([Deployment overrides](/docs/deploy-overrides)) |
| `--allow-unauthenticated` | `access: public` in `gregale.yaml`. On Hobby and above a new app asks for a Gregale API key until you set it. |
| Request-based idle scale to zero | Idle instances pause in memory ~1s after the last request, then park as a snapshot ([Scale to zero](/docs/scale-to-zero)) |
| `--min-instances` | `gregale app scale my-api --min 1` (Pro and Scale) |
| Regions | Apps run in one region today, in Canada |
| Cloud Run Jobs | [Jobs](/docs/jobs) (on demand or on a schedule) |
| Cloud Scheduler HTTP targets | [Crons](/docs/crons), which send a `POST` to a path on your app |
| Secret Manager env mounts | [Secrets](/docs/secrets) (`gregale env set`) and [environment variables](/docs/env) |
| Cloud SQL for PostgreSQL | [Managed PostgreSQL](/docs/postgres) bound as `DATABASE_URL`, or keep Cloud SQL over a public IP (Pro and Scale) |
| Memorystore | A [Redis-compatible cache](/docs/redis) (beta, Hobby and up, 512 MB at most), bound as `REDIS_URL` |
| Cloud Storage | [Object storage](/docs/object-storage) (S3-compatible) or keep Cloud Storage over HTTPS |
| Application Default Credentials | None. Google's metadata server isn't reachable, so calls to Google APIs need a key you store as a secret. |
| Revision traffic splitting / Cloud Deploy | Automatic canary [rollouts](/docs/rollouts) (1% → 10% → 50% → 100% with automatic 5xx rollback) and `gregale rollback my-api --to v41` |
| Cloud Logging | `gregale logs my-api` ([Logs](/docs/logs)) |
| [Spend cap budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps) (cover Cloud Run, not Cloud SQL) | Hard monthly spend caps on every paid plan ([Cost controls](/docs/cost-controls)) |

## Take stock

Write down what each service depends on before you change anything:

```bash
gcloud run services list
gcloud run services describe my-api --region us-central1
gcloud run jobs list
gcloud scheduler jobs list --location us-central1
gcloud sql instances list
```

Look for code that relies on Google's metadata server (`169.254.169.254`), such as a client library with no explicit credentials. Gregale blocks that address ([Egress denylist](/docs/egress-denylist)), so create a service account with only the roles the app needs, store its JSON key as a secret and pass it to the client.

## Deploy your existing image or source

If you already push images to Google Artifact Registry (`<region>-docker.pkg.dev`), you can deploy the exact digest without changing your CI build first. Check compatibility:

```bash
gregale deploy check --image us-central1-docker.pkg.dev/my-project/api/server@sha256:<digest>
```

For a private Artifact Registry repository, grant a GCP service account `roles/artifactregistry.reader`, base64-encode its JSON key, and store it on the Gregale app ([Registry credentials](/docs/registry-credentials)):

```bash
gregale deploy --create-only --name my-api
base64 -i gcp-reader-key.json | tr -d '\n' | \
  gregale registry set --app my-api \
    --registry us-central1-docker.pkg.dev \
    --user _json_key_base64 \
    --password-stdin
```

If you want Gregale to build from source instead, add `gregale.yaml` at your repository root to replace the Cloud Run flags:

```yaml
# gregale.yaml
access: public
hosting:
  health: /healthz
release:
  command: alembic upgrade head
```

Preview source detection without uploading:

```bash
gregale deploy --dry-run
```

An image deploy reads no `gregale.yaml` from a repository. Open such an app with `gregale app update my-api --no-require-authn`.

## Copy the configuration

Export the plain environment variables as quoted `KEY="value"` lines:

```bash
gcloud run services describe my-api --region us-central1 --format=json \
  | jq -r '.spec.template.spec.containers[0].env[]?
           | select(.value != null and .name != "DATABASE_URL")
           | "\(.name)=\(.value|@json)"' > cloudrun.env
```

Gregale reads the file the way dotenv does, so multi-line values, quotes and `#` arrive intact. Variables that come from Secret Manager have no value in that output. Add them one by one:

```bash
printf 'STRIPE_KEY=%s\n' \
  "$(gcloud secrets versions access latest --secret=stripe-key)" >> cloudrun.env
```

## Create the database

```bash
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

This creates `my-api-postgres` and binds it twice: `DATABASE_URL` for the running app and `MIGRATION_DATABASE_URL` for its release command. Only the second one can change the schema, so point your migrations at it ([Run database migrations on deploy](/docs/postgres-migrations)). Cloud SQL creates PostgreSQL 18 by default and Gregale creates 16 unless you say otherwise; a database can't move to an older version.

An app that connects through the Cloud SQL Unix socket (`/cloudsql/...`) or a Cloud SQL connector library needs a small change: read the ordinary `postgres://` URL in `DATABASE_URL` instead.

## Copy the database

Run the [Cloud SQL Auth Proxy](https://docs.cloud.google.com/sql/docs/postgres/connect-auth-proxy) on your laptop and dump through it:

```bash
cloud-sql-proxy my-project:us-central1:my-instance --port 15432

# in a second terminal
pg_dump "postgres://USER:PASSWORD@localhost:15432/DBNAME" \
  -Fc --no-owner --no-acl -f app.dump
```

A database that uses Google-only extensions, such as `google_ml_integration`, can't be restored elsewhere as is. Leave them out with `--exclude-extension` (`pg_dump` 17 or later).

Restore the file with the import app from [Move an existing PostgreSQL database](/docs/postgres-import). Its release command runs `pg_restore`, because a release command is the only place that receives a login allowed to create tables. The guide shows how to upload the dump to a private bucket and hand over a signed link. The import runs in one transaction and prints each table's row count to compare.

**Keeping Cloud SQL for now?** Give the instance a public IP and require TLS, put its address in `cloudrun.env` as `DATABASE_URL`, and open the port with `gregale app egress-ports add my-api 5432` (Pro and Scale). Cloud SQL admits only the networks you authorize, so you also need a fixed outgoing address: a [static egress IP](/docs/static-egress-ip), which the Scale plan includes.

## Deploy and test

```bash
# Source build:
gregale deploy --name my-api --secrets-file cloudrun.env --wait
# Or the existing Artifact Registry image:
gregale deploy --name my-api \
  --image us-central1-docker.pkg.dev/my-project/api/server@sha256:<digest> \
  --secrets-file cloudrun.env --wait
rm cloudrun.env
```

The values are sealed before the first deployment starts. Open the printed address, sign in, create a record and read it back. Check status or failures:

```bash
gregale app health my-api --errors
gregale logs my-api
```

## Jobs, schedules, and several services

- **Cloud Scheduler.** An HTTP target becomes a [cron](/docs/crons). It sends a `POST` with `X-Faas-Invocation-Source: cron`, a header Gregale removes from visitors' requests, so check it where you used to verify Google's OIDC token. A run has 30 seconds.
- **Cloud Run Jobs.** Batch containers move to [Jobs](/docs/jobs) (`gregale job create nightly --image ... --schedule "0 3 * * *"`).
- **Several services.** Services that call each other over private URLs deploy together in one [project](/docs/multi-service) Compose file and use names such as `http://worker.internal:10081`. The identity tokens they attached to each request are no longer needed.

## Switch traffic

A day before, lower your DNS record's TTL to 60 seconds. Then add the domain and publish the `TXT` record it prints, which proves ownership and moves no traffic:

```bash
gregale domain create --app my-api --domain api.example.com
```

On the day:

1. **Stop writes on Cloud Run.** [Setting the scaling to 0](https://docs.cloud.google.com/run/docs/managing/services) disables a service; requests in progress finish first. Pause the schedules as well:

   ```bash
   gcloud run services update my-api --region us-central1 --scaling=0
   gcloud scheduler jobs pause nightly --location us-central1
   ```

2. **Make the final copy.** Take a fresh dump and import it over the rehearsal copy with `REPLACE=yes` ([final copy](/docs/postgres-import#6-make-the-final-copy)).
3. **Move DNS** from Google's records or load balancer address to the target Gregale printed, then wait for the certificate:

   ```bash
   gregale domain verify api.example.com --wait --timeout 10m
   ```

4. **Check the real hostname:** a page, a sign-in, a write. Then create the crons.

## The way back

Until people write to the new database, going back is quick: run `gcloud run services update my-api --region us-central1 --scaling=auto`, resume the schedules and point DNS at Google again. After that, new rows exist only on Gregale, and returning means copying the database the other way.

After a week, delete the service, then the Cloud SQL instance, the load balancer and any reserved IP address: those are billed whether or not the service receives traffic. Delete the service account keys you created for the move.

_Google Cloud's commands, versions and spend caps were checked in its docs on December 25, 2026. We tested the import with synthetic databases, not with a live Cloud SQL instance._
