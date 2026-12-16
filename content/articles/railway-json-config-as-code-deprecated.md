**Railway stops reading `railway.json` and `railway.toml` on January 1, 2027
for services already using Config as Code.** New services cannot opt in.
If your start command or health check lives only in the old file, the next
deploy after the cutoff can lose that setting.

Run `railway config migrate` in the linked repository to preview a
project-wide `.railway/railway.ts`. The preview leaves your service and
files unchanged. Check the generated settings against the service that
is running before you switch to the new file.

**Staying on Railway?** [Preview the config migration](#migrate-on-railway)
in a non-production environment first.

**[Try this with one service](#try-the-same-node-service-before-moving-traffic)**
on Gregale. Deploy the example to a temporary URL and check its response.
Keep your Railway service, database, and DNS unchanged.
Running Postgres too? [Check my migration requirements](#check-my-migration-requirements).

Railway’s [Config as Code overview](https://docs.railway.com/config-as-code)
and [migration guide](https://docs.railway.com/infrastructure-as-code)
were checked on December 16, 2026. The current cutoff replaces the
December 1, 2026 date in earlier guidance.

| Item                  | Detail                                                                                |
| --------------------- | ------------------------------------------------------------------------------------- |
| Cutoff date           | **January 1, 2027** for legacy services; new services cannot opt in                   |
| Replacement           | Project-wide `.railway/railway.ts` (apply with `railway config apply`)                |
| Generate file         | `railway config migrate --apply`                                                      |
| Stop reading old file | `railway config migrate cutover` (run per environment before deleting old file)       |
| Roll back cutover     | `railway config migrate undo` (restores snapshot from `.railway/.cac-migration.json`) |

## What changes at the cutoff

- **The file stops being read.** Today Railway reads `railway.json` or
  `railway.toml` at every deploy and lets it override the dashboard for that
  deployment. The dashboard itself is never updated from the file. After the
  cutoff, the next deploy ignores the file, so any setting that lives only
  there, such as a start command, a pre-deploy migration, a health check or
  a cron schedule, is gone from that deploy on.
- **Config moves from deploys to an apply step.** Railway does not read
  `.railway/` during deploys. The Railway CLI compares `.railway/railway.ts`
  with your project and applies the difference when you run
  `railway config apply`, on your machine or from CI. Editing the file in a
  pull request changes nothing until that step runs.
- **One file covers more.** `railway.json` described one service.
  `.railway/railway.ts` describes the project: services, databases, volumes,
  buckets, custom domains, variables and replicas. TypeScript is generally
  available; Python and Go files are in beta.

## Migrate on Railway

Start with a non-production environment. From the repository that holds
`railway.json` or `railway.toml`, preview the translation first.

```bash
railway login
railway link
railway config migrate
```

Compare the preview with your build and start commands, health check,
pre-deploy migration and cron schedule. Run `railway config migrate --apply`
to write `.railway/railway.ts`. If the CLI offers to run cutover, decline
until you have reviewed the file. In a monorepo the file can cover several
services.

For **each environment** that uses the old file, link that environment,
check the stored paths and clear them once you are ready to switch.

```bash
railway config migrate status
railway config migrate cutover
railway config plan
```

Read the plan before running `railway config apply`. Stop if it proposes
removing a volume or service you need. Cutover clears the stored Config
File path in the linked environment and leaves the running deployment in
place. A path in another environment can still point to the same file.

For example, if staging and production both use `railway.json`, a successful
staging cutover still leaves production dependent on the file. Finish both
environments before pushing the deletion. On the next deployment, check
the start command, migration output and health endpoint in each one.

What to watch for:

- **Delete the old file last.** If you push the deletion while the path is
  still set, the next build fails because the config file is not found.
- **A file with no stored path is easy to miss.** When a service's settings
  show no config file path, Railway still reads a `railway.toml` or
  `railway.json` at the service root or the repository root. Cutover does
  not list that service, so copy those settings into `.railway/railway.ts`
  and apply them before you delete the file.
- **Check cron schedules separately before cutover.** In
  Railway CLI v5.77.1, the migration summary
  [lists `cron`](https://github.com/railwayapp/cli/blob/v5.77.1/src/commands/config/migrate.rs#L464-L466)
  even though the generated file only
  [records the old `deploy.cronSchedule` in a comment](https://github.com/railwayapp/cli/blob/v5.77.1/src/commands/config/migrate.rs#L950-L955). The comment does not
  configure a schedule. Check the service's saved schedule in each target
  environment. In non-production, wait for a fresh, harmless scheduled run and
  check it with
  [`railway cron list`](https://docs.railway.com/cli/cron):
  `railway cron list --service <service> --environment <environment>`.
  A manual run shows the job can execute, not that the schedule survived.
- **Read the plan.** Cutover never touches a volume, but in a file that
  manages the whole project, leaving a resource out means deleting it.
  `railway config apply` deletes a volume the generated file does not
  include. Non-interactive applies need `--confirm-destructive` for any
  delete.
- **One repository per service?** Run `migrate` in each one. It writes a
  named partial (`export const partial = "<service>"`), so each repository
  manages only its own services.
- **Secrets stay out of the file.** If you import the whole project with
  `railway config pull`, existing variable values are written as
  `preserve()`, so they stay on Railway instead of in your repository.

`railway config migrate undo` restores the old Config File paths in the
linked environment, from a snapshot cutover saves in
`.railway/.cac-migration.json`.

## The same service in three files

A service built with `npm run build`, started with `npm start`, migrated
with `npm run db:migrate` before each deploy and checked at `/health`:

`railway.json`, deprecated:

```json
{
  "$schema": "https://railway.com/railway.schema.json",
  "build": { "buildCommand": "npm run build" },
  "deploy": {
    "startCommand": "npm start",
    "preDeployCommand": ["npm run db:migrate"],
    "healthcheckPath": "/health"
  }
}
```

`.railway/railway.ts`, its replacement:

```ts
import { defineRailway, project, service } from 'railway/iac';

export default defineRailway(() => {
  const web = service('web', {
    build: 'npm run build',
    start: 'npm start',
    preDeploy: 'npm run db:migrate',
    healthcheck: '/health',
  });

  return project('my-app', { resources: [web] });
});
```

`gregale.yaml`, if you move the service:

```yaml
access: public
hosting:
  start: npm start
  health: /health
release:
  command: npm run db:migrate
```

There is no build line: Gregale installs dependencies from the lockfile and
runs the `build` script in `package.json` when there is one. `access: public`
matters: a Railway service with a public domain is open to anyone, while a
Gregale app on Hobby and above needs a Gregale API key unless it declares
`access: public`. The file travels with your source, and Gregale applies it
on every deploy, with no separate apply step. It can also bind a managed
PostgreSQL database under `databases:`, and with `create` the deploy creates
the database when it is missing; the deploy never changes or deletes one.

## Moving the service instead

If you are rewriting the config anyway, here is where each Config as Code
setting goes on Gregale:

| `railway.json`              | Gregale                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| `build.builder`             | A `Dockerfile` at the source root is built as is; without one, Gregale detects Node, Python or Go |
| `build.dockerfilePath`      | `build.dockerfile` in `gregale.yaml`                                                              |
| `build.buildCommand`        | None needed: the Node `build` script runs; other build steps go in a `Dockerfile`                 |
| `build.watchPatterns`       | In a [project](/docs/multi-service), a push rebuilds only the services whose files changed        |
| `deploy.startCommand`       | `hosting.start`                                                                                   |
| `deploy.preDeployCommand`   | `release.command`: runs before the new version serves, while the previous one keeps serving       |
| `deploy.healthcheckPath`    | `hosting.health`                                                                                  |
| `deploy.cronSchedule`       | A [cron](/docs/crons) that calls a path on your app, or a scheduled [job](/docs/jobs)             |
| `deploy.restartPolicyType`  | None needed: an instance that stops answering three checks in a row restarts                      |
| `environments.pr` overrides | A [preview environment](/docs/preview-environments) for every pull request                        |

### Try the same Node service before moving traffic

[Download the runnable example](/examples/railway-config-to-gregale.zip).
It uses a small `railway.toml` with `startCommand = "npm start"` and
`healthcheckPath = "/healthz"`. The matching `gregale.yaml` keeps
`npm start` under `hosting.start` and `/healthz` under `hosting.health`.
There is intentionally no database or migration in this smoke test.

From the unpacked directory, run:

```sh
gregale deploy --dry-run --name railway-config-demo
gregale deploy --name railway-config-demo
```

Choose an unused app slug and leave Railway serving at its current hostname.
Check `/version` on the temporary hostname shown by Gregale. The sample
returns `{"ok":true,"source":"railway-config-demo","revision":"v1"}`.
For a real app, check a representative API response or read-only database
call too. A 200 on health alone does not prove the migration worked.

For a second revision on Gregale, change the sample's `revision` to `v2`
and run:

```sh
gregale deploy --name railway-config-demo --no-traffic
```

Use the exact deployment URL the CLI prints, with your Gregale token if
the app is private. Compare that candidate's body with the existing app
URL before promoting anything.

**Verified on Gregale.** The authenticated candidate returned `revision:
"v2"` on `/version` at 0% traffic while the stable app URL still returned
`revision: "v1"`. The candidate rejected an anonymous request with HTTP 401. We checked `/version` because Gregale can answer `/healthz` at the edge
without running your app code. This tested the Gregale deploy and candidate
check, not Railway's account cutover or a database migration.

Bring over only the variables your app needs. Replace any Railway private
addresses that Gregale cannot reach. Configure credentials as Gregale
secrets, not in the sample, a committed environment file, or CI logs.

Before you move, check what does not carry over. Gregale has no persistent
volumes, so state goes in [managed PostgreSQL](/docs/postgres) or
[object storage](/docs/object-storage). It runs
[Redis-compatible caches](/articles/redis-compatible-cache-scale-to-zero) but
no managed MySQL or MongoDB. The [Railway migration guide](/docs/migrate-from-railway) covers the
database, several services and switching your domain.

## Can I test my API and Postgres before switching DNS?

Yes. Leave Railway serving customers and use a separate Gregale app and
managed PostgreSQL database. The Node example above tests routing only.
For the database rehearsal, use your API with synthetic data and keep
production credentials out of the test.

1. **Check the app.** Load your schema and a sample order. Read that order
   through the temporary URL, write a second one and read it back. Compare
   the response fields and status codes with your API contract.
2. **Check recovery.** A [restore drill](/docs/postgres-restore-drills)
   can verify a table on a temporary branch without switching the app.
   To rehearse a [coordinated rollback](/docs/rollback-with-database),
   attach one managed database for migrations with `--access migration`.
   Deploy a test migration, write another order and roll back the test
   app and database together within the seven-day restore window.
3. **Account for later writes.** The switch briefly stops the test app
   and its first request starts it cold. Check that the old app can read
   the restored schema. The newest order stays on the original database.
   [See the rows before and after a local restore](/articles/rollback-code-and-database#what-happens-to-orders-after-a-postgresql-restore)
   and decide how to reconcile later writes before moving production data.

[Run the order example locally](https://github.com/gregale-dev/postgres-migration-rollback-demo#reproduce-the-result)
with PostgreSQL 16 to see which rows survive a restore. The [database
transfer and domain switch](/docs/migrate-from-railway#the-database) are
separate steps.

### Check my migration requirements

For one API with 512 MB of RAM and one managed database, the recovery
method can change which plan fits.

- **Hobby ($10/month)** includes one database, 1 GiB of pooled storage and
  25 CU-hours per month. A drill uses a short-lived branch slot.
- **Pro ($30/month)** includes three databases, 5 GiB and 75 CU-hours per
  month. A coordinated rollback needs a spare permanent database slot for
  the restored copy. Two existing databases plus the copy fit.
- **Scale ($99/month)** includes ten databases. If you already have
  three, the rollback needs a fourth slot.

Count every app and database on the account. Check peak storage with the
copy present and monthly compute against the [plan limits](/docs/plans).
App compute beyond the allowance costs $0.05 per GB-RAM-hour. Extra
Postgres compute or storage requires database overage to be enabled.

## Config files compared

|                    | Railway Config as Code            | Railway Infrastructure as Code                                          | Gregale                                                      |
| ------------------ | --------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| File               | `railway.json` or `railway.toml`  | `.railway/railway.ts` (`.py` and `.go` in beta)                         | `gregale.yaml`                                               |
| Status             | Deprecated; read until 2027-01-01 | Generally available                                                     | Current                                                      |
| Scope              | One service's build and deploy    | A project environment: services, databases, volumes, domains, variables | One app and the databases it binds                           |
| When it takes hold | At each deploy                    | When `railway config apply` runs, locally or in CI                      | At each deploy                                               |
| Can it delete?     | No                                | Yes: in a whole-project file, a resource left out is deleted on apply   | No: a deploy can create a missing database, never delete one |

Sources, checked 2026-11-27:
[Railway: Config as Code](https://docs.railway.com/config-as-code),
[Railway: Config as Code reference](https://docs.railway.com/config-as-code/reference),
[Railway: Infrastructure as Code](https://docs.railway.com/infrastructure-as-code),
[Railway: Infrastructure as Code reference](https://docs.railway.com/infrastructure-as-code/reference),
[Railway CLI: railway config](https://docs.railway.com/cli/config).

## Pricing

The local `gregale deploy --dry-run` check is free. The API example can
run without a database. Gregale Free covers 1 app with 256 MB
and 20 GB-RAM-hours a month. Hobby costs $10 a month for 5 apps with 512 MB
each and 200 GB-RAM-hours, and includes one managed PostgreSQL database.
Free excludes managed PostgreSQL. [Compare Gregale and Railway](/vs/railway)
on idle time and monthly allowances, or see
[Gregale pricing](/pricing) and
[Migrate from Railway](/docs/migrate-from-railway).
