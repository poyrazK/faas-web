**The best Railway alternative depends on why you're leaving. For a fixed
monthly price per service, pick Render. For many regions, Fly.io. For your own
cloud account, Northflank. For your own server, Coolify. For releases that
roll themselves back and apps that stop billing when idle, Gregale. If your
bill is small and one of Railway's four regions suits you, staying is often
the better choice.**

| If you need…                                                         | Start with                                              |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| The same kind of host, at a fixed price per service                  | [Render](#render)                                       |
| Users on several continents                                          | [Fly.io](#flyio)                                        |
| To run in your own AWS, Google Cloud or Azure account                | [Northflank](#northflank)                               |
| Billing per request, next to other Google Cloud services             | [Google Cloud Run](#google-cloud-run)                   |
| A low fixed price for one small service                              | [DigitalOcean App Platform](#digitalocean-app-platform) |
| Heroku add-ons                                                       | [Heroku](#heroku)                                       |
| Self-hosting on a server you control                                 | [Coolify](#coolify-self-hosted)                         |
| Gradual releases, automatic rollback and idle apps that stop billing | [Gregale](#gregale)                                     |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 24, 2026; the team prices on January 1, 2027._

## Why teams leave Railway

- **The bill follows usage.** Railway meters memory at $10 per GB a month and
  CPU at $20 per vCPU a month, by the second. That is efficient for a busy
  service but harder to predict than a fixed price. You can set a hard limit,
  but [reaching it takes all your workloads offline](https://docs.railway.com/pricing/cost-control).
- **Four regions.** Railway runs in [California, Virginia, Amsterdam and
  Singapore](https://docs.railway.com/deployments/regions). Teams with users or
  data rules elsewhere need another host.
- **No deployment into your own cloud account.** Railway's Enterprise options
  are shared or dedicated machines that Railway manages.
- **Compute stays on.** Outside the Free plan, a service runs and bills all the
  time unless you turn on
  [Serverless](https://docs.railway.com/reference/app-sleeping) and redeploy. It
  can then sleep after 5 to 10 minutes without outbound traffic, and
  [an open database connection keeps it awake](#an-open-database-connection-keeps-a-quiet-service-running).
- **A bad release reaches everyone.** Once its
  [health check](https://docs.railway.com/deployments/healthchecks) passes, a new
  version takes all traffic. You
  [roll back from the dashboard](https://docs.railway.com/deployments/deployment-actions).

### An open database connection keeps a quiet service running

Railway decides by outbound packets whether a service is idle. Its
[Serverless docs](https://docs.railway.com/deployments/serverless) name what counts: database connections that
are kept open, a connection pooler, framework telemetry, a time check, and traffic to your other services on the
private network. So an ordinary API with a connection pool may never sleep, not even at night. The metrics tab
shows only public traffic, so you won't see the cause there. The first request after a sleep can also return a
502, so set your uptime monitor to try twice.

Whether your app holds a connection depends on the library, and most people never chose:

| Library              | What it does with idle connections, by default | How to let them go                     |
| -------------------- | ---------------------------------------------- | -------------------------------------- |
| node-postgres (`pg`) | Closes them after 10 seconds                   | Don't set `min` or a long idle timeout |
| Go `database/sql`    | Keeps 2 open                                   | `db.SetConnMaxIdleTime(...)`           |
| SQLAlchemy           | Keeps up to 5 open                             | `poolclass=NullPool`                   |
| HikariCP (Java)      | Keeps the whole pool open, 10 connections      | `minimumIdle=0` and an `idleTimeout`   |

The same habit costs money on Gregale, so that is where we measured it, on December 29, 2026. A small Node API
with a managed PostgreSQL database got one request with one query every five minutes. First its pool held on to
its connections. Then we let the pool close them after half a second, with `idleTimeoutMillis: 500`. That has
to be shorter than the second after which Gregale pauses an idle app:

| While one request came every 5 minutes | Pool holds connections                | Pool closes them after 0.5 s                |
| -------------------------------------- | ------------------------------------- | ------------------------------------------- |
| App time billed                        | About 230 seconds an hour             | About 43 seconds an hour                    |
| Database awake                         | About 50 minutes an hour              | 27 minutes an hour                          |
| Time for the query                     | 16 ms, or 1 second after it had slept | 0.7 to 0.9 seconds, because it starts first |

The first column comes from a 22-minute run, the second from five single requests, both scaled to an hour.
Letting go of the connections cut the app's time to a fifth and the database's to about half. What you pay for
it is a slower first query. A query every five minutes still keeps the database awake almost half the time. So
if an uptime check is the only caller at night, point it at a path that doesn't ask the database anything.

Don't move for this alone if you have one small service. An app that uses 100 MB costs about $1 a month in
memory on Railway, awake or not. It starts to count with ten quiet services, or with one that holds 1 GB.

### When to stay on Railway

Stay if your usage is under about $5 a month: Hobby costs $5 and includes $5 of
usage, so a $3 workload costs $5 in total and an $8 workload $8, before tax. Stay
too if you rely on its project canvas, on MySQL, MongoDB and Redis templates
next to your app, or on PR environments that already work for you. Its
PostgreSQL can also be converted to a high-availability cluster, so check that
before you leave over the database.

## At a glance

| Platform                      | Free option                                                                 | Lowest paid option                                                        | How compute is billed                                                     | Idle apps                                                               |
| ----------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | By memory and time, CPU included, only while an instance runs             | Pauses about a second after its last request and stops billing          |
| **Render**                    | Free web services (512 MB) that spin down after 15 minutes idle             | Render Starter: $7 a month, 512 MB, always on                             | Monthly price per instance, plus a workspace plan                         | Only free web services spin down; waking takes about a minute           |
| **Fly.io**                    | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                   | By the second while a Machine runs                                        | Machines can stop or suspend when idle and start on the next request    |
| **Northflank**                | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on            | Northflank 0.5 vCPU / 1 GB plan: $12 a month                              | By the second: $0.01667 per vCPU-hour, $0.00833 per GB-hour               | Sandbox services are always on                                          |
| **Google Cloud Run**          | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month    | No plan: pay per use                                                      | While starting, shutting down or handling a request, rounded up to 100 ms | Scales to zero; minimum instances are billed while idle                 |
| **DigitalOcean App Platform** | Static sites only (up to 3 apps)                                            | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB                  | Monthly rate per service, prorated by the second                          | Services bill at their monthly rate; only jobs bill just while they run |
| **Heroku**                    | None. Heroku Eco dynos are $5 a month and sleep after 30 minutes idle       | Heroku Basic dyno: $7 a month, 0.5 GB, always on                          | Monthly price per dyno                                                    | Eco dynos sleep; Basic and larger dynos run all the time                |
| **Coolify**                   | Self-host the dashboard for free on your own server                         | Coolify Cloud starts at $5 a month for 2 servers                          | You pay the server provider separately                                    | The server bill continues while apps are idle                           |

### Workers, databases and regions

| Platform                      | Always-on worker                           | PostgreSQL                                     | Regions                                                                |
| ----------------------------- | ------------------------------------------ | ---------------------------------------------- | ---------------------------------------------------------------------- |
| **Railway**, for comparison   | Any service with no public address         | Template, with an option for high availability | 4: California, Virginia, Amsterdam, Singapore                          |
| **Gregale**                   | A background service, billed while it runs | Managed, on Hobby and above                    | 1: Beauharnois, Canada                                                 |
| **Render**                    | Background worker, from $7 a month         | Managed                                        | 5: Oregon, Ohio, Virginia, Frankfurt, Singapore                        |
| **Fly.io**                    | A process group in the same app            | Managed                                        | 6 for new apps: San Jose, Ashburn, London, Frankfurt, Singapore, Tokyo |
| **Northflank**                | A service without a public port            | Managed add-on, also MySQL, MongoDB and Redis  | Northflank's cloud, or your own account                                |
| **Google Cloud Run**          | Worker pools                               | Cloud SQL, a separate product                  | More than 40                                                           |
| **DigitalOcean App Platform** | Worker component, from $5 a month          | Managed, or a $7 development database          | 10                                                                     |
| **Heroku**                    | Worker dyno, from $7 a month always on     | Heroku Postgres                                | United States and Europe                                               |
| **Coolify**                   | Any container                              | One-click, on your server                      | Wherever your server is                                                |

## What the same app costs

One service with 512 MB of memory that never sleeps, for a full month:

| Platform                      | A month                                                               |
| ----------------------------- | --------------------------------------------------------------------- |
| **Fly.io**                    | $3.69 (shared-cpu-1x, 512 MB)                                         |
| **DigitalOcean App Platform** | $5                                                                    |
| **Railway Hobby**             | $5 of memory, plus CPU at $20 per vCPU; the $5 plan includes $5 of it |
| **Render**                    | $7                                                                    |
| **Heroku**                    | $7 (Basic dyno)                                                       |
| **Gregale Hobby**             | $18.54: the $10 plan, plus 171 GB-RAM-hours over its allowance        |

So for one service that is busy around the clock, Gregale isn't the low-cost
choice. That changes when apps are idle part of the day: the same app awake for
eight hours a day uses about 124 GB-RAM-hours. It fits in the $10 plan and
leaves 76 for the plan's other four apps.

### Five developers, with a staging copy

A Railway Hobby workspace is for one developer, and a project in it holds up to 3 members. A team of
five needs Pro: $20 a month with $20 of usage in it and unlimited seats. That is hard to beat. This is
an API, a worker and Postgres, once for production and once for staging:

| Platform                      | Production | With staging                                                        |
| ----------------------------- | ---------- | ------------------------------------------------------------------- |
| **Railway Pro**               | From $20   | About $20 in our model, still inside the included usage             |
| **Heroku**                    | $19        | $38                                                                 |
| **DigitalOcean App Platform** | $25        | $42, with a $7 development database for staging                     |
| **Gregale Pro**               | $30        | $30, if the databases are awake up to about 10 hours a day together |
| **Render Pro**                | $45        | $65                                                                 |
| **Gregale Scale**             | $99        | About $100, with a worker that polls Postgres all day               |
| **Fly.io Team**               | $250       | $250, with $150 of usage in it                                      |

So a team rarely leaves Railway to save money. It leaves for a fixed price, another region, its own cloud
account, or a release that reaches one percent of the traffic first. The line items are in
[what a team pays for an API, a worker and Postgres](/articles/team-hosting-cost-api-worker-postgres).

## The alternatives

### Gregale

Swaps Railway's usage bill for a monthly plan with an allowance, and keeps the
part of usage billing that helps: a Gregale app stops billing about a second
after its last request, where a Railway service bills until the Serverless
setting sleeps it after 5 to 10 quiet minutes. Paid plans start with a cap on
overage already set, where Railway's hard limit is off until you set it. Each
instance runs in its own Firecracker microVM. Every production release goes to
1%, 10%, 50% and then 100% of traffic and rolls back on its own if 5xx errors
rise; on Railway a new deployment takes all traffic once its health check
passes. Managed PostgreSQL, object storage, crons, workflows and MCP servers
are built in, with a preview environment for every pull request on every plan.

- **Pricing:** Hobby $10, Pro $30 and Scale $99 a month, and nobody pays per seat. Pro covers 25 apps
  with 1 GB each and 1,000 GB-RAM-hours, enough for an API and a worker of 512 MB that never stop. Its
  database can be awake about 10 hours a day; one that never rests needs Scale. Compute is billed by memory and
  time, as on Railway, but CPU is included, it bills only while an instance runs, and a spend cap you
  set stops the bill. Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month.
- **Better than Railway when:** you want releases that reach real traffic
  gradually and roll themselves back, apps that stop billing about a second
  after they go idle, and a fixed plan whose spend cap is on from the start.
- **Watch out for:** one region today; no durable local disk, so state goes in
  managed PostgreSQL or object storage; no managed MySQL or MongoDB. An app
  busy around the clock usually costs less on Railway. Progressive rollouts,
  team organizations, jobs, workflows and MCP hosting are in beta, managed PostgreSQL starts on Hobby, and Free allows one hourly cron.

### Render

The predictable option: a fixed monthly price per instance instead of
per-second usage. A Render Starter instance is $7 a month for 512 MB and 0.5
CPU and runs all month, with managed Postgres and preview environments. Free
web services spin down after 15 minutes and take about a minute to wake, and
free Render Postgres databases expire after 30 days. Releases work like
Railway's: a deploy takes all traffic once healthy, and rolling back is
manual.

- **Better than Railway when:** you prefer a predictable price per instance,
  need a persistent disk (Render charges $0.25 per GB a month), or host static
  sites next to your services.

### Fly.io

Also bills by the second, but for Machines you size and place yourself: a
shared-cpu-1x Machine is $2.19 a month with 256 MB or $6.70 with 1 GB while it
runs, and Machines can stop or suspend when idle. Fly.io runs them as
Firecracker microVMs. It is [closing 11 of its 17 regions](https://community.fly.io/t/2027-region-consolidation/29308)
in early 2027 and keeps six, in North America, Europe and Asia. Its canary deploy strategy
health-checks one new Machine before replacing the rest, where Railway
switches all at once.

- **Better than Railway when:** your users are spread across continents, or
  you want low-level control over each Machine, its size and its volumes. You
  set up more of it yourself, in `fly.toml`.

### Northflank

Bills by the second like Railway, at the rates in the table above, and offers
fixed plans too: 0.5 vCPU and 1 GB is $12 a month. Its free Sandbox (2
services, 2 jobs and 1 database, up to $20 of resources a month) stays on
instead of sleeping, but asks for a payment method. The difference
is where it runs: on Northflank's own cloud, or in a cluster in your own cloud
account, which pay-as-you-go plans can use too.

- **Better than Railway when:** you expect to move workloads into your own
  cloud account later and want one tool for both.

### Google Cloud Run

Bills per request instead of per second of uptime, after a monthly free tier,
so with request-based billing an idle service costs nothing without waiting 10
minutes for a sleep setting. Unlike Railway, databases are not one click: they
are separate Google Cloud products, as are queues and networking. Releases can
shift traffic between revisions gradually, by hand or in Cloud Deploy canary
phases, rather than all at once.

- **Better than Railway when:** you already run on Google Cloud. Databases,
  queues and networking are separate Google Cloud products that you connect
  yourself.

### DigitalOcean App Platform

A fixed monthly rate per service, prorated by the second, from $5 a month for
1 shared vCPU and 512 MiB, with a $7 development database. Its free tier
covers static sites only.

- **Better than Railway when:** you want a fixed price instead of usage, or
  you already use DigitalOcean Droplets or managed databases and want
  everything on one bill.

### Heroku

Fixed monthly dynos instead of usage: an Eco dyno is $5 a month and sleeps
after 30 minutes idle, and a Basic dyno is $7 a month for 0.5 GB, always on.
There is no free plan. Databases and other services come from the largest
add-on marketplace rather than one-click templates. Heroku's
[December 2026 update](https://www.heroku.com/blog/an-update-on-heroku/) says
new customers can still sign up with a card, while new Enterprise contracts are
limited.

- **Better than Railway when:** you depend on Heroku add-ons or need Shield
  dynos for compliance.

### Coolify (self-hosted)

An open-source dashboard for deploying apps and databases on servers you run
yourself. Self-hosting is free with every feature; Coolify Cloud runs the
dashboard for you at $5 a month for 2 connected servers, plus $3 for each
additional server. Either way you bring, pay for and patch the servers, and
they bill all month whether or not your apps get traffic.

- **Better than Railway when:** you run steady 24/7 workloads and want the
  most RAM and CPU per dollar on your own VPS, with root access and durable
  local volumes.

## How to try one before you move

1. **Move one stateless service first,** not the database. Keep Railway running.
2. **Copy the variables,** and look for `RAILWAY_` names in your code: they
   won't exist on the new host.
3. **Test on the new host's address** with a real request, a background job and
   a deliberate bad release. Time how long the rollback takes.
4. **Compare a full week of cost,** including egress and storage, with the same
   week on Railway.
5. **Then plan the database:** a dump and restore needs a write pause. Lower the
   DNS TTL the day before, and keep the old database until you've checked the
   new one.

### Moving to Gregale

Gregale builds Node, Python and Go from source, or uses your Dockerfile,
reads the start command in a `railpack.json`, and takes configuration as
environment variables and secrets. Deploy, then move the database to managed
PostgreSQL on Hobby or above. [Compare the app and database bill](/articles/managed-postgres-pricing-compared#what-an-api-and-postgres-cost-together)
before moving the data. [Migrate from Railway](/docs/migrate-from-railway) maps each
Railway setting step by step; see also the
[Gregale vs Railway comparison](/vs/railway). If the service has a
`railway.json` or `railway.toml`, Railway stops reading it on January 1, 2027:
[the Railway configuration migration guide](/articles/railway-json-config-as-code-deprecated)
shows where each field goes in `gregale.yaml`.

We tried it on December 29, 2026 with a small Node service and its `railway.json`. Gregale doesn't read that
file, and most of it wasn't needed: the start command came from `package.json`, and Gregale found the `/health`
path in the code. Only the migration in `preDeployCommand` has to be written down again, in `gregale.yaml`:

```yaml
access: public
release:
  command: npm run migrate
```

With the migration included, the service was live after 68 seconds. Without `access: public`, an app on a paid
plan answers only requests that carry a Gregale API key.

In commands, from the app's repository:

```bash
gregale deploy --dry-run
railway variables --kv | grep -v '^RAILWAY_' > railway.env
gregale deploy --name my-api --secrets-file railway.env
rm railway.env
gregale add postgres --app my-api --region <region>
```

## Sources

Checked against each vendor's own pages on December 24, 2026, and Railway's Serverless page again on
December 29:
[Railway pricing](https://railway.com/pricing),
[Railway plans](https://docs.railway.com/reference/pricing/plans),
[Railway regions](https://docs.railway.com/deployments/regions),
[Railway cost control](https://docs.railway.com/pricing/cost-control),
[Railway PostgreSQL](https://docs.railway.com/databases/postgresql),
[Railway Serverless docs](https://docs.railway.com/deployments/serverless),
[Render pricing](https://render.com/pricing),
[Render free instances](https://render.com/docs/free),
[Render regions](https://render.com/docs/regions),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io deploys](https://fly.io/docs/launch/deploy/),
[Fly.io regions](https://fly.io/docs/reference/regions/),
[Northflank pricing](https://northflank.com/pricing),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Cloud Run worker pools](https://docs.cloud.google.com/run/docs/deploy-worker-pools),
[Cloud Run traffic migration](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Heroku pricing](https://www.heroku.com/pricing/),
[An update on Heroku](https://www.heroku.com/blog/an-update-on-heroku/),
[Coolify pricing](https://coolify.io/pricing),
[Gregale pricing](/pricing).

If a volume is part of the bill, [Railway volume pricing over a year](/articles/railway-volume-pricing-over-a-year) models what the volume and its backups cost as data grows.

Related: [Railway vs Supabase](/articles/railway-vs-supabase).

If you have decided to leave, [move to Gregale while the old host keeps running](/solutions/move-to-gregale).
