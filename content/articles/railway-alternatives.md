**If your Railway Hobby usage stays under $5 a month, switching to
another paid host may cost more.** Railway credits the subscription
toward usage. A $3 workload costs $5 in total, and an $8 workload costs $8,
before tax. Check the [Railway billing examples](https://docs.railway.com/pricing/plans)
against your last invoice before moving.

For a fixed instance price, start with Render or DigitalOcean App Platform.
For traffic that arrives in bursts, compare Cloud Run and Gregale. If a
worker must stay connected all day, compare the full month of compute
and [check the cost of idle connections](/articles/websockets-scale-to-zero-platforms-compared).
The [eight alternatives](#at-a-glance) include both managed hosts and a
self-hosted option.

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 6, 2026. We rechecked Railway
and Coolify pricing on December 13, 2026._

## Why teams look for a Railway alternative

- **The bill follows usage.** Railway meters memory at $10
  per GB a month and CPU at $20 per vCPU a month, by the second. That is
  efficient for a busy service but harder to predict than a fixed price.
- **Compute stays on.** Railway's free services sleep when idle. Otherwise a
  service runs, and bills, all the time unless you turn on Railway's
  [Serverless setting](https://docs.railway.com/reference/app-sleeping) and
  redeploy. A service can then sleep after 5 to 10 minutes without outbound
  traffic. An active database connection can keep it awake.
- **Releases switch traffic after a health check.** With a
  [health check](https://docs.railway.com/deployments/healthchecks) configured,
  Railway switches traffic when the endpoint returns a 2xx response. You
  can [roll back from the dashboard](https://docs.railway.com/deployments/deployment-actions).

## At a glance

| Platform                      | Free option                                                                 | Cheapest paid option                                     | How compute is billed                                                     | Idle apps                                                               |
| ----------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps                    | By memory and time, CPU included, only while an instance runs             | Pauses about a second after its last request and stops billing          |
| **Render**                    | Free web services (512 MB) that spin down after 15 minutes idle             | Render Starter: $7 a month, 512 MB, always on            | Monthly price per instance, plus a workspace plan                         | Only free web services spin down; waking takes about a minute           |
| **Fly.io**                    | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB  | By the second while a Machine runs                                        | Machines can stop or suspend when idle and start on the next request    |
| **Northflank**                | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on            | Northflank 0.5 vCPU / 1 GB plan: $12 a month             | By the second: $0.01667 per vCPU-hour, $0.00833 per GB-hour               | Sandbox services are always on                                          |
| **Google Cloud Run**          | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month    | No plan: pay per use                                     | While starting, shutting down or handling a request, rounded up to 100 ms | Scales to zero; minimum instances are billed while idle                 |
| **DigitalOcean App Platform** | Static sites only (up to 3 apps)                                            | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB | Monthly rate per service, prorated by the second                          | Services bill at their monthly rate; only jobs bill just while they run |
| **Heroku**                    | None. Heroku Eco dynos are $5 a month and sleep after 30 minutes idle       | Heroku Basic dyno: $7 a month, 0.5 GB, always on         | Monthly price per dyno                                                    | Eco dynos sleep; Basic and larger dynos run all the time                |
| **Coolify**                   | Self-host the dashboard for free on your own server                         | Coolify Cloud starts at $5 a month for 2 servers         | You pay the server provider separately                                    | The server bill continues while apps are idle                           |

## The alternatives

### Gregale

Swaps Railway's usage bill for a monthly plan with an allowance and a hard
spend cap, and keeps the part of usage billing that helps: a Gregale app stops
billing about a second after its last request, where a Railway service bills
until the Serverless setting sleeps it after about 10 quiet minutes. Each
instance runs in its own Firecracker microVM. Every production release goes to
1%, 10%, 50% and then 100% of traffic and rolls back on its own if 5xx errors
rise; on Railway a new deployment takes all traffic once its health check
passes. Managed PostgreSQL, object storage, crons, workflows and MCP servers
are built in, with a preview environment for every pull request on every plan.

- **Pricing:** Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a
  month, and stops at the allowance rather than billing you. Paid plans are
  Hobby $10, Pro $30 and Scale $99 a month; Hobby covers 5 apps with 512 MB
  each and 200 GB-RAM-hours. Compute is billed by memory and time, as on
  Railway, but CPU is included, it bills only while an instance runs, and a
  spend cap you set stops the bill.
- **Better than Railway when:** you want a fixed monthly plan with a hard
  spend cap, releases that reach real traffic gradually and roll themselves
  back, and apps that stop billing about a second after they go idle instead
  of after 10 quiet minutes.
- **Watch out for:** one region today; no durable local disk, so state goes in
  managed PostgreSQL or object storage; no managed MySQL or MongoDB. An app
  busy around the clock usually costs less on Railway. Progressive rollouts,
  jobs, workflows and MCP hosting are in beta, managed PostgreSQL starts on Hobby, and Free allows one hourly cron.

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
Firecracker microVMs in many regions worldwide. Its canary deploy strategy
health-checks one new Machine before replacing the rest, where Railway
switches all at once.

- **Better than Railway when:** your users are spread across continents, or
  you want low-level control over each Machine, its size and its volumes. You
  set up more of it yourself, in `fly.toml`.

### Northflank

Bills by the second like Railway, at the rates in the table above, and offers
fixed plans too: 0.5 vCPU and 1 GB is $12 a month. Its free Sandbox (2
services, 2 jobs and 1 database) stays on instead of sleeping. The difference
is where it runs: on Northflank's own cloud, or in a cluster in your own cloud
account.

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
add-on marketplace rather than one-click templates. Heroku moved to a
sustaining engineering model in February 2026.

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

## How to choose

- **A fixed price per instance:** Render, or DigitalOcean App Platform for a
  lower entry price.
- **Per-request billing:** Google Cloud Run.
- **Per-second billing in many regions:** Fly.io.
- **Your own cloud account later:** Northflank.
- **Heroku add-ons:** Heroku.
- **Your own VPS, with a dashboard:** Coolify.
- **A fixed plan with a hard spend cap, idle apps that stop billing in a
  second, and gradual releases with automatic rollback:** Gregale.

## Moving from Railway to Gregale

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

In commands, from the app's repository:

```bash
gregale deploy --dry-run
railway variables --kv | grep -v '^RAILWAY_' > railway.env
gregale deploy --name my-api --secrets-file railway.env
rm railway.env
gregale add postgres --app my-api --region <region>
```

## Sources

Checked against each vendor's own pages on December 6, 2026:
[Railway pricing](https://railway.com/pricing),
[Railway plans](https://docs.railway.com/reference/pricing/plans),
[Railway Serverless guide](https://railway.com/guides/cut-idle-costs-serverless),
[Railway Serverless docs](https://docs.railway.com/deployments/serverless),
[Render pricing](https://render.com/pricing),
[Render free instances](https://render.com/docs/free),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io deploys](https://fly.io/docs/launch/deploy/),
[Northflank pricing](https://northflank.com/pricing),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Cloud Run traffic migration](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Heroku pricing](https://www.heroku.com/pricing/),
[An update on Heroku](https://www.heroku.com/blog/an-update-on-heroku/),
[Coolify pricing](https://coolify.io/pricing),
[Gregale pricing](/pricing).

If a volume is part of the bill, [Railway volume pricing over a year](/articles/railway-volume-pricing-over-a-year) models what the volume and its backups cost as data grows.

Related: [Railway vs Supabase](/articles/railway-vs-supabase).
