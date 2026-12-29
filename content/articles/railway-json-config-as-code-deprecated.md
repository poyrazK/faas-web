**Railway stops reading `railway.json` and `railway.toml` on January 1, 2027.**
The replacement is one `.railway/railway.ts` file for the whole project. After
the cutoff an old file is ignored without an error: the deploy still works, but
a setting that exists only in that file, such as a health check or a start
command, no longer applies.

To move, run `railway config migrate` in the repository, check the result
against the old file, run `railway config migrate cutover` in each environment,
then `railway config plan` and `railway config apply`. Delete the old file last.

**Check one thing first.** `migrate` copies 12 settings. It doesn't copy your
cron schedule, restart policy or per-environment overrides, and it doesn't say
so for the last two. [See the list](#what-railway-config-migrate-does-not-copy).

| Your situation                                        | Go to                                                                                  |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| One repository, one or more services                  | [Migrate in five steps](#migrate-in-five-steps)                                        |
| The file has a cron, restart policy or `environments` | [What the command doesn't copy](#what-railway-config-migrate-does-not-copy)            |
| `builder` says `NIXPACKS`, or you build a Dockerfile  | [Fix the builder](#nixpacks-railpack-or-a-dockerfile)                                  |
| A monorepo, or one repository per service             | [Monorepos and split repositories](#monorepos-and-split-repositories)                  |
| The service shows no config file path                 | [Files Railway finds by itself](#files-railway-finds-by-itself)                        |
| The build says the config file was not found          | [Errors during the move](#errors-during-the-move)                                      |
| January 1 has passed and you did nothing              | [If you miss the cutoff](#if-you-miss-the-cutoff)                                      |
| You would rather move the service                     | [Try it with one service on Gregale](#try-the-same-node-service-before-moving-traffic) |

_Gregale publishes this page, and Gregale competes with Railway. The Railway
facts come from its [Config as Code](https://docs.railway.com/config-as-code)
and [Infrastructure as Code](https://docs.railway.com/infrastructure-as-code)
docs and the source of Railway CLI 5.91.2, checked on December 25, 2026._

## What changes on January 1, 2027

- **The cutoff is a hard date.** Railway's docs call January 1, 2027 a hard
  cutoff. Older forum answers still say December 1, 2026, which was the
  earlier date.
- **New services can't use the old files.** Only services that already use
  Config as Code can keep it until then.
- **The dashboard takes over.** Today the file overrides the dashboard at each
  deploy, and the dashboard is never updated from the file. After the cutoff
  only the dashboard settings, or your new file, count.
- **Config moves out of the deploy.** Railway does not read `.railway/` when it
  deploys. The CLI compares the file with your project and changes it when you
  run `railway config apply`, on your machine or in CI. Merging a pull request
  that edits the file changes nothing until that step runs.
- **`railpack.json` is a different file.** It configures the Railpack builder
  and isn't part of this change.

To see what is at risk, open a recent deployment in the dashboard. Railway
marks each setting that came from the config file with a file icon. Those are
the settings you lose if you do nothing.

## Migrate in five steps

Start with a staging environment, and use a current CLI. Railway changed this
command several times in December 2026, and older versions miss files with
custom names.

**1. Preview.**

```bash
railway login
railway link
railway config migrate --variables=unmanaged --show
```

This writes nothing. `--show` prints the whole file instead of a summary.
`--variables` decides who owns your environment variables. `unmanaged` leaves
them alone on Railway, which is the safer first move. With `managed`, the file
owns every variable, and one you leave out has to be declared, marked
`preserve()` or ignored. In a script or CI the command stops without this flag:

```text
Pass --variables=managed or --variables=unmanaged.
```

**2. Write the file and complete it.** Run the same command with `--apply`
instead of `--show`. It creates `.railway/railway.ts` and doesn't touch the
service. If it offers to run cutover, say no for now. Compare the file with
your old one line by line and add
[what is missing](#what-railway-config-migrate-does-not-copy).

**3. Cut over.** This clears the stored config file path on the services your
new file declares, in the linked environment.

```bash
railway config migrate status
railway config migrate cutover
```

It doesn't start a deployment, change variables or touch volumes. The paths it
cleared are saved in `.railway/.cac-migration.json`, and
`railway config migrate undo` puts them back.

**4. Plan, read, apply.** Run these straight after cutover, before the next
deploy, so there is no gap in which neither file counts.

```bash
railway config plan
railway config apply
```

A file that manages the whole project deletes what it leaves out. Stop if the
plan removes a volume, a database or a service you want to keep.

**5. Repeat, then delete.** Do steps 3 and 4 in every environment that has its
own path. Deploy each one and check the start command, the pre-deploy output
and the health check. Only then delete `railway.json` or `railway.toml`.

## What railway config migrate does not copy

The migration command in CLI 5.91.2 reads four build settings and eight deploy
settings into the new file. Railway's own
[config schema](https://railway.com/railway.schema.json) has more than that.
We compared the two in the
[command's source](https://github.com/railwayapp/cli/blob/v5.91.2/src/commands/config/migrate.rs):

| Setting in the old file                                                       | After `migrate`                                      |
| ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| `builder`, `buildCommand`, `dockerfilePath`, `watchPatterns`                  | Copied                                               |
| `startCommand`, `preDeployCommand`, `healthcheckPath`, `healthcheckTimeout`   | Copied, and so is `preDeployTimeoutSeconds`          |
| `numReplicas`, `region`, `multiRegionConfig`                                  | Copied                                               |
| `cronSchedule`                                                                | Only as a comment, although the summary lists `cron` |
| `restartPolicyType`, `restartPolicyMaxRetries`                                | Not copied, no warning                               |
| `drainingSeconds`, `overlapSeconds`                                           | Not copied, no warning                               |
| `sleepApplication`, `limitOverride`, `requiredMountPath`, `ipv6EgressEnabled` | Not copied, no warning                               |
| `railpackVersion`, `nixpacksPlan`, `nixpacksConfigPath`, `nixpacksVersion`    | Not copied, no warning                               |
| `environments` (settings for one environment or for pull requests)            | Not copied, no warning                               |

The new file starts from your project's current settings, so a value that is
also saved in the dashboard is still there. The ones at risk are those that
only the old file had.

The new format does accept these settings. They go under `deploy`. We checked
this with version 3.26.0 of Railway's `railway` package, and the schedule and
restart policy came through:

```ts
import { defineRailway, project, service } from 'railway/iac';

export default defineRailway((ctx) => {
  const production = ctx.environment === 'production';

  const nightly = service('nightly', {
    start: 'node report.js',
    replicas: 1,
    deploy: {
      cronSchedule: '0 3 * * *',
      restartPolicyType: 'ON_FAILURE',
      restartPolicyMaxRetries: 3,
    },
  });

  const web = service('web', {
    build: 'npm run build',
    start: 'npm start',
    preDeploy: 'npm run db:migrate',
    healthcheck: production ? '/health' : '/',
    deploy: { drainingSeconds: 10 },
  });

  return project('my-app', {
    variables: { managed: false },
    resources: [web, nightly],
  });
});
```

`ctx.environment` replaces the `environments` block. Install the package with
`npm install railway` if your editor can't find `railway/iac`.

For a cron service, wait for one scheduled run in staging after you apply. A
run you start by hand shows that the job works, not that the schedule survived.
[`railway cron list`](https://docs.railway.com/cli/cron) shows the schedule
Railway has.

## Nixpacks, Railpack or a Dockerfile

`migrate` copies the `builder` value as it is, and an old value can be wrong:

- **`NIXPACKS`.** Railway's reference now lists only `RAILPACK`, the default,
  and `DOCKERFILE`. Change the value to `RAILPACK` and test the build in
  staging. [Moving nixpacks.toml to
  Railpack](#moving-nixpackstoml-to-railpack) covers what breaks.
- **You have a Dockerfile.** Railway builds with a Dockerfile whenever it finds
  one, so a file that says `NIXPACKS` may never have used it. Write
  `builder: 'DOCKERFILE'`.
- **`dockerfilePath`** works only together with `builder: 'DOCKERFILE'`:

```ts
const api = service('api', {
  build: {
    builder: 'DOCKERFILE',
    dockerfilePath: 'apps/api/Dockerfile',
    watchPatterns: ['apps/api/**', 'packages/shared/**'],
  },
});
```

## Moving nixpacks.toml to Railpack

Nixpacks is in maintenance mode, and its README recommends Railpack. No end date is announced, and it
still builds on Coolify and Dokploy. The catch is your settings: Railpack doesn't read `nixpacks.toml` or
`NIXPACKS_*` variables, and it doesn't warn you. A start command, a build step or a system package that
exists only there is missing after the switch.

| Nixpacks (`nixpacks.toml` or variable)           | Railpack (`railpack.json` or variable)                           |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `[start] cmd` / `NIXPACKS_START_CMD`             | `deploy.startCommand` / `RAILPACK_START_CMD`                     |
| `[phases.build] cmds` / `NIXPACKS_BUILD_CMD`     | `steps.build.commands` / `RAILPACK_BUILD_CMD`                    |
| `[phases.install] cmds` / `NIXPACKS_INSTALL_CMD` | `steps.install.commands` / `RAILPACK_INSTALL_CMD`                |
| `[phases.setup] nixPkgs` / `NIXPACKS_PKGS`       | `packages`, for example `{ "node": "22" }` / `RAILPACK_PACKAGES` |
| `aptPkgs` / `NIXPACKS_APT_PKGS`                  | `buildAptPackages` and `deploy.aptPackages`                      |
| `providers`                                      | `provider`                                                       |
| `NIXPACKS_NO_CACHE`                              | `RAILPACK_DISABLE_CACHES`                                        |

A file that installed `ffmpeg` and started `node dist/server.js` becomes:

```json
{
  "$schema": "https://schema.railpack.com",
  "packages": { "node": "22" },
  "deploy": {
    "startCommand": "node dist/server.js",
    "aptPackages": ["...", "ffmpeg"]
  }
}
```

The `"..."` keeps Railpack's own list and adds yours. Railpack's packages come from Mise, so a Nix package
name may not exist there; system libraries go under the apt keys. It runs a Node app's `build` script by
itself.

Do it in this order:

1. Pin the language version in the repository, with `engines.node` or `.python-version`, while Nixpacks
   still builds the app.
2. Write `railpack.json` and leave `nixpacks.toml` in place. The two don't conflict.
3. Build a staging copy and read its log for the start command and the packages.
4. Compare it with production: one page, one background task, and whatever uses a system package.
5. Switch, keep the last Nixpacks deployment for a rollback, then delete `nixpacks.toml`.

Railpack is before version 1.0, so an unchanged repository can build differently after an update.
Since 0.46.0 (December 7, 2026), Flask and FastAPI start from the file Railpack finds, so `server.py`
starts as `server:app`. Since 0.45.0 (December 2), a project that pins nothing gets Go 1.26, Rust 1.98
and pnpm 12.

Gregale reads the start command and the Node and Python versions from the same `railpack.json`. On December
5, 2026 we deployed an app whose start command existed only in `nixpacks.toml`. The deploy failed,
because there was nothing to start. With `railpack.json` added, it was serving after 77 seconds. Apt packages
and custom steps go in a `Dockerfile` there.

## Monorepos and split repositories

**One repository, several services.** Run `migrate` once at the root. It finds
the config file of every linked service, including custom names such as
`/railway.web.json`, and writes one `.railway/railway.ts` for all of them. A
shared build now needs `watchPatterns` per service, or every push rebuilds
everything.

**One repository per service.** Run it in each repository. When it finds a
single service it writes a named partial:

```ts
export const partial = 'api';
```

That file manages only its own service, so an apply from one repository can't
delete the others. Don't mix the two styles: once an environment has one named
partial, every file that manages it needs a name. `railway config partials list`
shows who owns what, and `transfer` moves a service to another file.

**Secrets.** If the file owns the variables, existing values are written as
`preserve()`, not as plain text, so they stay on Railway.

## Files Railway finds by itself

If a service has no config file path in its settings, Railway still looks for
`railway.toml` and then `railway.json`, first in the service's root directory
and then in the repository root. These services were easy to miss: older CLI
versions didn't list them. CLI 5.91.2 shows them in `status` and `cutover` as
`auto-detected railway.toml/json`.

A new environment is the other trap. It starts with no stored path, so it can
pick up a root file you thought was retired. Renaming the old file is enough to
stop that, once its settings are in the new one.

## Errors during the move

| Message or symptom                               | Cause                                                     | Fix                                                                                              |
| ------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Build fails: config file was not found           | You deleted the file while the path was still set         | Restore the file, or clear the path with cutover                                                 |
| `plan` refuses a service with a Config File path | That service hasn't been cut over in this environment     | `railway config migrate cutover --service <name>`                                                |
| `No .railway/railway.{ts,py,go} found`           | You ran cutover before writing the new file               | `railway config migrate --apply` first                                                           |
| `.railway/railway.ts already exists`             | An earlier run, or `railway config pull`, wrote it        | Merge by hand from `--show`, or overwrite with `--force`                                         |
| `Service … is not managed by Config as Code`     | Nothing left to clear, or the new file doesn't declare it | Check the service name in `.railway/railway.ts`                                                  |
| The plan wants to delete a volume or service     | The file manages the whole project and leaves it out      | Add the resource, or use a named partial. Applies in CI need `--confirm-destructive` for deletes |

## If you miss the cutoff

Your running deployment stays up. From the next deploy on, the service uses its
dashboard settings. So on January 1:

1. Look at the last deployment from before the cutoff and note every setting
   with a file icon.
2. Enter the missing ones in the service settings: start command, pre-deploy
   command, health check path, cron schedule, watch paths.
3. Redeploy and check them. Move to `.railway/railway.ts` afterwards, without
   the time pressure.

`railway config pull` writes the new file from the project as it is on Railway.
It can't restore what only the old file knew, so keep `railway.json` in Git
history until you've compared the two.

## Run it from CI

Because a merge no longer changes the config, add a step that does. Railway
publishes a GitHub Action, `railwayapp/config@v1`, that plans on a pull request
and applies after the merge. With the CLI alone, save the plan and apply exactly
that plan:

```bash
railway config plan --out railway-plan.json
railway config apply --plan railway-plan.json --yes
```

The apply stops if the environment changed after the plan was made. For a
nightly check, `railway config plan --detailed-exit-code` exits with 2 when the
project no longer matches the file and with 0 when it does.

## The same service in three files

A service built with `npm run build`, started with `npm start`, migrated with
`npm run db:migrate` before each deploy and checked at `/health`.

`railway.json`, read until January 1, 2027:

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

`gregale.yaml`, if you move the service to Gregale:

```yaml
access: public
hosting:
  start: npm start
  health: /health
release:
  command: npm run db:migrate
```

|                    | Railway Config as Code           | Railway Infrastructure as Code                                    | Gregale                                                      |
| ------------------ | -------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------ |
| File               | `railway.json` or `railway.toml` | `.railway/railway.ts` (`.py` and `.go` in beta)                   | `gregale.yaml`                                               |
| Status             | Read until January 1, 2027       | Current                                                           | Current                                                      |
| Scope              | One service's build and deploy   | One environment: services, databases, volumes, domains, variables | One app and the databases it binds                           |
| When it takes hold | At each deploy                   | When `railway config apply` runs                                  | At each deploy                                               |
| Can it delete?     | No                               | Yes: in a whole-project file, a resource you leave out is deleted | No: a deploy can create a missing database, never delete one |

## Moving the service instead

If Railway works for you, stay and run the migration above. Your data doesn't
move. Gregale is worth a look if you want config that applies with each deploy,
or apps that aren't billed while nobody uses them.

| `railway.json`              | Gregale                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| `build.builder`             | A `Dockerfile` at the source root is built as is; without one, Gregale detects Node, Python or Go |
| `build.dockerfilePath`      | `build.dockerfile` in `gregale.yaml`                                                              |
| `build.buildCommand`        | None needed: the Node `build` script runs; other build steps go in a `Dockerfile`                 |
| `build.watchPatterns`       | In a [project](/docs/multi-service), a push rebuilds only the services whose files changed        |
| `deploy.startCommand`       | `hosting.start`                                                                                   |
| `deploy.preDeployCommand`   | `release.command`: runs before the new version serves, while the previous one keeps serving       |
| `deploy.healthcheckPath`    | `hosting.health`                                                                                  |
| `deploy.cronSchedule`       | A [cron](/docs/crons) that calls a path on your app                                               |
| `deploy.restartPolicyType`  | None needed: an instance that fails three checks in a row is replaced                             |
| `environments.pr` overrides | A [preview environment](/docs/preview-environments) for every pull request                        |

`access: public` matters. A Railway service with a public domain is open to
anyone, while a Gregale app on Hobby and above needs a Gregale API key unless
it declares `access: public`. The file can also bind a managed PostgreSQL
database under `databases:`. With `create`, the deploy creates the database
when it is missing; the deploy never changes or deletes one.

**Watch out for:** Gregale has no persistent volumes and no managed MySQL or
MongoDB. State goes in [managed PostgreSQL](/docs/postgres) or [object
storage](/docs/object-storage). It runs in one region today.

### Try the same Node service before moving traffic

[Download the runnable example](/examples/railway-config-to-gregale.zip).
It uses a small `railway.toml` with `startCommand = "npm start"` and
`healthcheckPath = "/healthz"`, and the matching `gregale.yaml`. There is no
database in it. From the unpacked directory, run:

```sh
gregale deploy --dry-run --name railway-config-demo
gregale deploy --name railway-config-demo
```

Choose an unused app name and leave Railway serving at its current hostname.
Open `/version` on the hostname Gregale prints. The sample returns
`{"ok":true,"source":"railway-config-demo","revision":"v1"}`.

Then change `revision` to `v2` in the sample and deploy it without traffic:

```sh
gregale deploy --name railway-config-demo --no-traffic
```

In our run the new version answered `v2` at its own URL while the app's URL
still answered `v1`, and the new version refused a request without a token with
HTTP 401. That tested the Gregale deploy, not a database move.

For a real app, bring over only the variables it needs and store credentials as
Gregale secrets. The [Railway migration guide](/docs/migrate-from-railway)
covers the database, several services and your domain. Test with a separate
database and made-up records first, and switch DNS last.

### Check my migration requirements

Count every app and database on the account, then compare them with the
[plan limits](/docs/plans):

- **Hobby ($10/month)** has 512 MB per app, one managed database, 1 GiB of
  database storage and 25 CU-hours per month.
- **Pro ($30/month)** has 1024 MB per app, three databases, 5 GiB and
  75 CU-hours per month.
- **Scale ($99/month)** has 2048 MB per app and ten databases.

App compute beyond the allowance costs $0.05 per GB-RAM-hour.

## Pricing

`gregale deploy --dry-run` is free. Gregale Free covers 1 app with 256 MB and 20
GB-RAM-hours a month, without managed PostgreSQL. Hobby costs $10 a month for 5
apps with 512 MB each and 200 GB-RAM-hours, and includes one managed PostgreSQL
database. One 512 MB service that is busy around the clock goes past that
allowance and comes to $18.54 a month, which is usually more than on Railway.
[Compare Gregale and Railway](/vs/railway) or see [Gregale pricing](/pricing).

## Sources

Checked on December 25, 2026:
[Railway: Config as Code](https://docs.railway.com/config-as-code),
[Config as Code reference](https://docs.railway.com/config-as-code/reference),
[Infrastructure as Code](https://docs.railway.com/infrastructure-as-code),
[Infrastructure as Code reference](https://docs.railway.com/infrastructure-as-code/reference),
[railway config](https://docs.railway.com/cli/config) and the
[Railway CLI 5.91.2 source](https://github.com/railwayapp/cli/tree/v5.91.2).
We ran the CLI without an account and read its source, and we didn't cut over a
live Railway project.
