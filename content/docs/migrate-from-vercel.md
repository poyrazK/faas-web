# Migrate from Vercel

Next.js backends and standalone Node or Python APIs usually move from Vercel to Gregale without code changes: Gregale builds Next.js in standalone mode or any `Dockerfile`, sets `PORT`, and passes configuration as environment variables. `vercel.json` does not carry over. This page maps Vercel's primitives to Gregale, then walks through a rehearsal, the switch and the way back.

The order that keeps downtime short: deploy to Gregale while Vercel keeps serving, test on the app's `gregale.app` address, then pause the Vercel project, copy the database once more if it moves too, and change DNS.

You don't have to move everything. A static site or a frontend can stay on Vercel and call an API on Gregale; [move only a slow cron export](/articles/vercel-cron-timeout-background-export) shows the smallest version of that.

## How Vercel maps to Gregale

| Vercel | Gregale |
| --- | --- |
| Project | App, deployed with `gregale deploy` |
| Vercel Function (Fluid compute) | Instance: a Firecracker microVM per instance. Idle apps pause after ~1s and park after the idle timeout ([Scale to zero](/docs/scale-to-zero)). |
| Next.js build (`next build`) | Source build reads `next build` + `next start` and packs `output: "standalone"` automatically when needed ([Deploy a Next.js app](/docs/deploy-nextjs)) |
| Framework API routes (`api/`) and Node/Python services | Server process listening on `0.0.0.0` and `PORT` ([Deploy a web framework](/docs/frameworks)) |
| Build & Output settings | `hosting.start`, `hosting.health`, and `release.command` in `gregale.yaml` ([Deployment overrides](/docs/deploy-overrides)) |
| Public `vercel.app` address | `access: public` in `gregale.yaml`. On Hobby and above a new app asks for a Gregale API key until you set it. |
| Function duration limits | A background worker or a job for work that outlives a request |
| Redirect and header rules in `vercel.json` | [Edge rules](/docs/edge-rules) (headers, rate limits, path checks) and [edge caching](/docs/cache) |
| Global CDN and edge regions | Apps run in one region today, in Canada. Put a CDN in front if visitors on several continents need fast static files. |
| Environment Variables | [Secrets](/docs/secrets) (`gregale env set`) and [environment variables](/docs/env) |
| Postgres from the Vercel Marketplace | [Managed PostgreSQL](/docs/postgres), bound to the app as `DATABASE_URL`, or keep the provider |
| Vercel Blob | [Object storage](/docs/object-storage) (S3-compatible buckets with direct signed uploads) |
| Vercel Cron Jobs and Schedules | [Crons](/docs/crons), which send a `POST` to a path on your app. Vercel sends a `GET`. |
| Persistent WebSockets / SSE | Supported on instances (`gregale app update my-api --websocket-enabled`) or held at the edge with [managed realtime](/docs/realtime) (beta) |
| Preview Deployments per PR | [Preview environments](/docs/preview-environments) |
| Custom domains | [Custom domains](/docs/custom-domains) |
| `vercel logs` | `gregale logs my-api` ([Logs](/docs/logs)) |
| Instant Rollback / Rolling Releases | Automatic 1% → 10% → 50% → 100% canary [rollouts](/docs/rollouts) with 5xx rollback, plus `gregale rollback my-api --to v41` |
| Spend Management | Hard monthly spend caps on every paid plan ([Cost controls](/docs/cost-controls)) |

## Translate vercel.json and framework settings

Keep the standard `scripts` in `package.json` (`build: "next build"`, `start: "next start"`). A Vercel setup with a cron:

```json
{
  "crons": [
    {
      "path": "/api/internal/cleanup",
      "schedule": "0 3 * * *"
    }
  ]
}
```

becomes `gregale.yaml`:

```yaml
# gregale.yaml
access: public
hosting:
  health: /api/health
triggers:
  - kind: cron
    app: my-api
    schedule: "0 3 * * *"
    path: /api/internal/cleanup
```

Leave the `triggers` block out until the switch, so the task doesn't run on both sides.

Two changes in the cron route itself:

```js
// app/api/internal/cleanup/route.js
export async function POST(request) {
  // Gregale removes X-Faas-* headers from visitors' requests.
  if (request.headers.get('x-faas-invocation-source') !== 'cron') {
    return new Response('Forbidden', { status: 403 });
  }
  await cleanup();
  return Response.json({ ok: true });
}
```

- **Method.** Vercel calls the route with `GET`, Gregale with `POST`.
- **Who may call it.** The header above replaces the `CRON_SECRET` check. A run has 30 seconds to answer; longer work belongs in a worker or a [job](/docs/jobs).

If you have standalone `api/*.ts` or `api/*.py` handlers with no HTTP server, wrap them into an Express, Hono or FastAPI app that listens on `0.0.0.0:$PORT`.

Check what Gregale detects from the repository root:

```bash
gregale deploy --dry-run
```

## Copy the configuration

Pull the production variables and drop the ones Vercel adds:

```bash
vercel env pull vercel.env --environment=production
grep -vE '^(VERCEL|NX|TURBO)[A-Z_]*=|^(DATABASE_URL|POSTGRES_|PG)' vercel.env > gregale.env
```

Gregale reads the file the way dotenv does, so the quotes Vercel writes are fine. Open it before you go on, because Vercel [can't return the values of Secret variables](https://vercel.com/docs/cli/env) and writes a placeholder for you to replace. Get those from where they were issued. If you keep the database where it is, put its `DATABASE_URL` back.

`NEXT_PUBLIC_*` values are compiled into the browser code when the app is built. If one of them holds your old `vercel.app` address, change it before you deploy.

## Create the app and its database

Skip the database command if Postgres stays with its current provider.

```bash
gregale deploy --create-only --name my-api
gregale add postgres --app my-api --postgres-major 18 --with-migrations
```

The second command creates `my-api-postgres` and binds it twice: `DATABASE_URL` for the running app and `MIGRATION_DATABASE_URL` for its release command. Only the second one can change the schema, so point Prisma or Drizzle migrations at it ([Run database migrations on deploy](/docs/postgres-migrations)). Gregale creates PostgreSQL 16 unless you say otherwise; choose a version at least as new as the one you leave.

## Copy the database

Dump with the provider's **direct** connection string, not the pooled one. Marketplace integrations usually add it to the project under a name such as `POSTGRES_URL_NON_POOLING` or `DATABASE_URL_UNPOOLED`:

```bash
pg_dump "$POSTGRES_URL_NON_POOLING" -Fc --no-owner --no-acl -f app.dump
```

Restore the file with the import app from [Move an existing PostgreSQL database](/docs/postgres-import). Its release command runs `pg_restore`, because a release command is the only place that receives a login allowed to create tables. The guide shows how to upload the dump to a private bucket and hand over a signed link. The import runs in one transaction and prints each table's row count to compare.

**Keeping the database?** Leave `DATABASE_URL` in `gregale.env`. Apps reach other hosts on ports 80 and 443 only, so on Pro and Scale open PostgreSQL's port with `gregale app egress-ports add my-api 5432` ([Networking](/docs/networking#outbound-connections)). A normal client-side pool works and a serverless driver isn't needed. Idle instances park, so let the pool drop connections that broke meanwhile ([Reconnect after a wake](/docs/scale-to-zero-reconnect-after-wake)).

**Vercel Blob.** Create an S3-compatible bucket with `gregale add bucket assets --app my-api`, copy the files, and replace `@vercel/blob` calls with an S3 client ([Object storage](/docs/object-storage)). Stored URLs that point at Vercel's blob host need to be rewritten in your database too.

## Deploy and test

```bash
gregale deploy --name my-api --secrets-file gregale.env --wait
rm vercel.env gregale.env
```

The values are sealed before the first deployment starts. Open the printed address and check a server-rendered page, a sign-in, an image that goes through `next/image`, and a write. If the deploy fails:

```bash
gregale app health my-api --errors
gregale logs my-api
```

Add the new address, and later the real domain, to the allowed callback URLs of your sign-in provider, and point webhooks at it when you switch.

## Switch traffic

A day before, lower your DNS record's TTL to 60 seconds. If Vercel hosts the DNS zone, move the zone or edit the record there. Then add the domain and publish the `TXT` record it prints, which proves ownership and moves no traffic:

```bash
gregale domain create --app my-api --domain www.example.com
```

On the day:

1. **Stop writes on Vercel.** Pause the project; visitors then see a [503 `DEPLOYMENT_PAUSED`](https://vercel.com/docs/projects/managing-projects) page. Skip this step if both versions use the same database and the same schema.

   ```bash
   vercel project pause my-project
   ```

2. **Make the final copy** if the database moves: take a fresh dump and import it over the rehearsal copy with `REPLACE=yes` ([final copy](/docs/postgres-import#6-make-the-final-copy)).
3. **Move DNS** from Vercel's target to the one Gregale printed, then wait for the certificate:

   ```bash
   gregale domain verify www.example.com --wait --timeout 10m
   ```

4. **Check the real hostname**, then add the `triggers` block and deploy again so the crons start.

## The way back

Until people write to the new database, going back is quick: `vercel project resume my-project` and point DNS at Vercel again. After that, new rows exist only on Gregale, and returning means copying the database the other way. If you kept the old database, both versions share it and going back is only a DNS change.

Keep the paused project for a week, then delete it and cancel Marketplace databases you no longer use, since they are billed separately.

_Vercel's commands and limits were checked in its docs on December 25, 2026. We tested the import with synthetic databases._
