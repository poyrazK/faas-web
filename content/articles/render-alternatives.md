**The best Render alternative depends on which part of the bill or the platform pushes you out. For usage billing with databases in one click, pick Railway. For several regions, Fly.io or Google Cloud Run. For a lower fixed price, DigitalOcean App Platform. For your own cloud account, Northflank. For your own server, Coolify or Dokploy. For paid apps that stop billing while idle, Gregale. If you run one small service that is busy all day, staying is often the better choice.**

| If your problem with Render is…                           | Start with                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------ |
| A fixed price for services that are quiet most of the day | [Gregale](#gregale) or [Google Cloud Run](#google-cloud-run) |
| The jump from 512 MB at $7 to 2 GB at $25                 | [Railway](#railway) or [Fly.io](#flyio)                      |
| No region near your users                                 | [Google Cloud Run](#google-cloud-run) or [Fly.io](#flyio)    |
| $25 a month before compute as soon as a teammate joins    | [Railway](#railway) or [Northflank](#northflank)             |
| The entry price of one small service                      | [DigitalOcean App Platform](#digitalocean-app-platform)      |
| Missing add-ons                                           | [Heroku](#heroku)                                            |
| Workloads must run in your own cloud account              | [Northflank](#northflank)                                    |
| You'd rather run the server yourself                      | [Coolify or Dokploy](#coolify-and-dokploy-self-hosted)       |
| A bad deploy reaches every user at once                   | [Gregale](#gregale)                                          |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 24, 2026; the team prices on January 1, 2027._

## Why teams leave Render

- **There are two bills.** Render charges for the workspace and for compute. A Hobby workspace is $0 but has [one member and at most 25 services](https://render.com/docs/platform-features-by-plan). Inviting a second person means Pro, $25 a month before any compute.
- **There is no 1 GB size.** The smallest paid instance is $7 a month for 512 MB and 0.5 CPU. The [next one](https://render.com/pricing) is $25 for 2 GB and 1 CPU. An app that needs 700 MB pays for 2 GB.
- **Bandwidth runs out early.** A Hobby workspace includes [5 GB of outbound traffic a month and Pro 25 GB](https://render.com/docs/outbound-bandwidth), then every GB is $0.15. An API that sends 100 GB a month from a Hobby workspace pays $14.25 for traffic, twice the price of the $7 instance that serves it. Database answers sent outside Render count too.
- **Paid instances never sleep, and free ones wake slowly.** A paid instance bills all month whether it serves one request or a million. A free web service spins down after 15 minutes without traffic and takes [about a minute](https://render.com/docs/free) to come back. [Does Render sleep?](/articles/does-render-free-tier-sleep) covers what that breaks.
- **A disk costs you zero-downtime deploys.** A service with a persistent disk runs one instance, and Render [stops it before starting the new one](https://render.com/docs/disks) on every deploy.
- **A release takes all traffic at once.** There is no percentage step. You [roll back by hand](https://render.com/docs/rollbacks), and a rollback turns automatic deploys off until you turn them on again.

### When to stay on Render

Stay if one $7 instance covers you, you work alone and you send less than 5 GB
a month: that bill is $7, and it won't surprise you. Stay too if you use static
sites, a persistent disk and cron jobs together, because no single platform
below replaces all three as directly. If only the bandwidth hurts, try
[compressing your JSON responses](/articles/render-bandwidth-pricing-api) before
you move anything.

## At a glance

| Platform                      | Free option                                                                 | Lowest paid option                                                                            | How compute is billed                                                     | Idle apps                                                               |
| ----------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people                     | By memory and time, CPU included, only while an instance runs             | Pauses about a second after its last request and stops billing          |
| **Railway**                   | Railway Free: $5 of usage a month                                           | Railway Hobby: $5 a month, including $5 of usage                                              | By the second: $10 per GB of memory and $20 per vCPU a month              | Free services sleep; the Serverless setting sleeps a service when quiet |
| **Fly.io**                    | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                                       | By the second while a Machine runs                                        | Machines can stop or suspend when idle and start on the next request    |
| **DigitalOcean App Platform** | Static sites only (up to 3 apps)                                            | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB                                      | Monthly rate per service, prorated by the second                          | Services bill at their monthly rate; only jobs bill just while they run |
| **Google Cloud Run**          | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month    | No plan: pay per use                                                                          | While starting, shutting down or handling a request, rounded up to 100 ms | Scales to zero; minimum instances are billed while idle                 |
| **Northflank**                | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on            | Northflank 0.5 vCPU / 1 GB plan: $12 a month                                                  | By the second: $0.01667 per vCPU-hour, $0.00833 per GB-hour               | Sandbox services are always on                                          |
| **Heroku**                    | None. Heroku Eco dynos are $5 a month and sleep after 30 minutes idle       | Heroku Basic dyno: $7 a month, 0.5 GB, always on                                              | Monthly price per dyno                                                    | Eco dynos sleep; Basic and larger dynos run all the time                |
| **Coolify, Dokploy**          | Self-host the dashboard for free on your own server                         | Coolify Cloud: $5 a month for 2 servers; Dokploy Cloud Hobby: $19.99 a month, server included | You pay for the server                                                    | The server bill continues while apps are idle                           |

### Which host replaces each Render feature

| On Render         | Direct replacement                                                                                             | Where it's missing                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Background worker | Railway, Fly.io process group, DigitalOcean worker, Heroku worker dyno, Northflank, Gregale background service | Cloud Run needs worker pools instead of a normal service                                  |
| Persistent disk   | Railway volume, Fly.io volume, Northflank, any folder on your Coolify or Dokploy server                        | Heroku, DigitalOcean App Platform and Gregale have none: use a database or object storage |
| Static site       | DigitalOcean App Platform, Coolify, Dokploy                                                                    | Gregale isn't built for static sites                                                      |
| Render Postgres   | Managed on Fly.io, Heroku, DigitalOcean, Northflank and Gregale; a template on Railway                         | Cloud Run: Cloud SQL is a separate product                                                |
| `render.yaml`     | Each host has its own file. Gregale [reads parts of it](#what-we-wrote-in-place-of-renderyaml)                 | Everywhere: plan to write the new file                                                    |

## We moved a Render-style app and then broke it on purpose

Price tables don't show what a move feels like, so we did one. The app has the three parts most
Render projects have: a web service, a background worker and a cron job. On December 28, 2026 we
deployed it to Gregale, our own platform, and measured five things:

| What we did                                          | What happened                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| Deployed the web service and the worker, one command | Both live after 46 seconds                                                    |
| Ran the cron job every minute                        | 5 of 5 runs succeeded                                                         |
| Let the web service sleep, then opened it, 5 times   | 0.63 to 0.67 s, against 0.47 to 0.48 s when it was awake                      |
| Watched the worker while the web service slept       | It kept working, with a log line every 10 seconds                             |
| Released a version that answers `/api` with 500      | **1 of 991 requests failed.** The release was withdrawn 21 s after it started |

**Waking up** cost about 0.2 seconds, measured from Turkey against a server in Canada. For
comparison, Render says that a free web service needs about a minute. A paid Render instance
never sleeps, so it has no wait at all, and it bills for the quiet hours.

**The broken release** is the part to test on every host you consider. We sent five requests a
second the whole time. The new version first got 1% of them, answered one with an error, and
was taken away. On a host that switches all traffic at once, every one of those requests fails
until somebody presses rollback. One setting mattered: during a release Gregale calls `/`, and
our broken version still answered that. So we named the route that counts first:

```bash
gregale app my-api --release-probe-paths /api
```

A mistake that shows no error, such as a wrong price on a page, gets through on every host.

### What we wrote in place of render.yaml

The web service and the worker fit in a short Compose file, and the cron job is one command:

```yaml
# compose.yaml
name: my-shop
services:
  web:
    build: ./web
    ports: ['3000:3000']
    x-gregale-access: public
  worker:
    build: ./worker
```

```bash
gregale deploy
gregale cron create --app my-shop-web --schedule "0 6 * * *" --path /tasks/report
```

Don't rely on the `render.yaml` itself. Gregale's `deploy --project` reads service names, start
commands and schedules from it, but when we deployed from that file alone, only the web service
went live. The cron job failed, because on Render it is a command that ends, and Gregale waited
for a server. Turn such a command into a route that the cron calls. A run has 30 seconds; longer
work belongs in the worker.

## What a small API and its database cost

One web service with 512 MB that never sleeps, plus the smallest paid
PostgreSQL, for a full month:

| Platform                      |                    Service |                          Database |  Total |
| ----------------------------- | -------------------------: | --------------------------------: | -----: |
| **Fly.io**                    |                      $3.69 |                       $4 (256 MB) |  $7.69 |
| **DigitalOcean App Platform** |                         $5 | $7 (development database, 512 MB) |    $12 |
| **Heroku**                    |                         $7 |              $5 (1 GB of storage) |    $12 |
| **Render**, Hobby workspace   |                         $7 |      $6.30 (with 1 GB of storage) | $13.30 |
| **Render**, Pro workspace     | $7 + $25 for the workspace |                             $6.30 | $38.30 |

Railway bills this app by use: 512 MB of memory is about $5 a month, and CPU,
the database's memory and its volume come on top. Gregale isn't the low-cost
choice for this app. A 512 MB service that never pauses costs $18.54 on
Gregale Hobby, and the database included in that plan is sized for apps with
quiet hours. Awake about three hours a day, the service and a 400 MB database
fit in the $10 plan, with three quarters of its memory allowance left for other
apps.
[Managed Postgres pricing compared](/articles/managed-postgres-pricing-compared)
has the database side in detail.

### What a team of five pays

Render's price jumps when the second person joins, because a Hobby workspace has one seat. A Pro
workspace is $25 a month for any number of people. Here are five developers with an API, a worker and
Postgres in production, 512 MB for each service, all of it always on:

| Platform          | For the team                           | For the app                                                     |         A month |
| ----------------- | -------------------------------------- | --------------------------------------------------------------- | --------------: |
| **Heroku**        | Nothing, up to 25 members              | Two dynos at $7, Postgres at $5                                 |             $19 |
| **Railway**       | Pro, $20, with $20 of usage in it      | By memory and CPU                                               |        From $20 |
| **Northflank**    | Nothing                                | Two services at $5.40, Postgres at $13.17                       |          $23.97 |
| **DigitalOcean**  | Nothing                                | Two containers at $5, Postgres at $15                           |             $25 |
| **Gregale Pro**   | In the plan, up to 50 members          | In the plan, with the database awake up to about 10 hours a day |             $30 |
| **Render**        | Pro workspace, $25                     | Two instances at $7, Postgres at $6                             | $45 and storage |
| **Gregale Scale** | In the plan, up to 200 members         | In the plan, with the database awake day and night              |             $99 |
| **Fly.io**        | Team plan from the fourth person, $250 | Inside the $150 of usage that the plan includes                 |            $250 |

If the $25 is your only reason to leave, four hosts here cost less than Render and have the same always-on
database. Gregale Pro is for a team that also wants releases that undo themselves, and whose database rests
at night. A worker that asks Postgres for jobs around the clock keeps it awake, needs Scale, and is then
better off on Render. [The same stack with staging](/articles/team-hosting-cost-api-worker-postgres) shows
what a second copy adds.

## The alternatives

### Gregale

Gregale charges nothing for the hours a paid app isn't used. An app pauses
about a second after its last request, on every plan, and wakes in
milliseconds from a memory snapshot instead of taking a minute to start. It
runs web services, background services, crons, workflows and MCP servers, each
instance in its own Firecracker microVM, with managed PostgreSQL, object
storage and a preview environment for every pull request. A release goes to 1%,
10%, 50% and then 100% of traffic and rolls back on its own if 5xx errors rise.

- **Pricing:** paid plans are Hobby $10, Pro $30 and Scale $99 a month, with no charge for the
  workspace or for each person. Pro covers 25 apps with 1 GB each and 1,000 GB-RAM-hours, and keeps
  its Postgres awake about 10 hours a day; a database in use day and night needs Scale. Extra use is
  billed by memory and time, CPU included, up to a spend cap you set. Gregale Free is $0 for 1 app
  with 256 MB and 20 GB-RAM-hours a month.
- **Better than Render when:** you run several small APIs that are quiet part
  of the day, or a bad deploy must not reach every user.
- **Watch out for:** one region today; no persistent disks, so state goes in
  managed PostgreSQL or object storage; not built for static sites. An app busy
  around the clock costs less on Render's $7 instance. Progressive rollouts,
  team organizations, workflows and MCP hosting are in beta, managed PostgreSQL starts on Hobby,
  and Free allows one hourly cron.

### Railway

Memory and CPU are metered separately, so a 700 MB app pays for 700 MB. That
fixes Render's jump from 512 MB to 2 GB. Hobby is $5 a month with $5 of usage
inside it, and Pro is $20 with unlimited seats, against $25 for a Render Pro
workspace that includes no compute. Postgres, Redis, MySQL and MongoDB come as
templates. A quiet service keeps billing unless you turn on Serverless, which
sleeps it 5 to 10 minutes after its last outbound traffic.

- **Better than Render when:** your memory needs fall between Render's sizes,
  your team is small, or you want several kinds of database next to the app.
- **Watch out for:** four regions, a bill that moves with use, and outbound
  traffic at $0.05 per GB.

### Fly.io

You choose the size of each Machine in small steps: $2.19 a month with 256 MB,
$3.69 with 512 MB and $6.70 with 1 GB, billed by the second and only while it
runs. Machines can stop or suspend when idle. Outbound traffic in North
America and Europe is $0.02 per GB, against Render's $0.15. In exchange you
own more of the setup, in `fly.toml`.

- **Better than Render when:** you need a 1 GB instance, send a lot of traffic,
  or want copies of the app in several regions.
- **Watch out for:** Fly.io is [closing 11 of its 17 regions](https://community.fly.io/t/2027-region-consolidation/29308)
  between January and March 2027 and keeps San Jose, Ashburn, London,
  Frankfurt, Singapore and Tokyo. London and Tokyo are the two that
  Render doesn't have.

### Google Cloud Run

Bills only while a request is being handled, on paid services as well as free
use, and runs in more than 40 regions, where Render has five. You can send a
share of traffic to a new revision. Postgres isn't part of the service: Cloud
SQL, queues and networking are separate Google Cloud products that you connect
yourself.

- **Better than Render when:** you already use Google Cloud, or need a region
  in South America, Africa, Australia or the Middle East.
- **Watch out for:** more to configure than Render, and a separate price list
  for each product you add.

### DigitalOcean App Platform

The nearest thing to Render's pricing model, with a lower first step and a
1 GB size: $5 a month for 512 MiB and $10 for 1 GiB, with 50 GiB and 100 GiB of
outbound traffic included. More traffic is $0.02 per GiB. Up to three static
sites are free. It runs in 12 locations.

- **Better than Render when:** you want a flat price with more bandwidth in it,
  or already use Droplets or DigitalOcean databases.
- **Watch out for:** no persistent disk on App Platform, and its $7 development
  database is meant for development.

### Northflank

Charges for compute by the second and [nothing per seat](https://northflank.com/pricing).
Its free Sandbox keeps 2 services, 2 jobs and a database running without sleep,
though it asks for a payment method. A 0.5 vCPU, 1 GB plan is $12 a month. The
same dashboard can deploy into a cluster in your own AWS, Google Cloud or Azure
account.

- **Better than Render when:** compliance or cloud credits mean the workload
  has to run in your own account.
- **Watch out for:** more concepts to learn than a Render service.

### Heroku

The closest to Render's workflow, with the largest add-on marketplace of the
platforms here. A Basic dyno is $7 a month for 0.5 GB, the same as Render's
smallest paid instance, and Eco dynos are $5 a month and sleep after 30 minutes
idle. Heroku's [December 2026 update](https://www.heroku.com/blog/an-update-on-heroku/)
says service and prices don't change for existing customers and that new
customers can still sign up with a card, while new Enterprise contracts are
limited.

- **Better than Render when:** you depend on specific add-ons or need Shield
  dynos for compliance.
- **Watch out for:** no free plan, and 1 GB of memory costs $50 a month.

### Coolify and Dokploy (self-hosted)

Two open-source dashboards that give you Git deploys, databases and
certificates on your own server. Both are free to self-host. Coolify Cloud runs
the dashboard for $5 a month for 2 servers, plus $3 for each extra one. Dokploy
Cloud Hobby is $19.99 a month with a 1 vCPU, 2 GB server included. You do the
patching, backups and monitoring that Render does today.

- **Better than Render when:** you have several services that run all day and
  someone who is happy to look after a server.
- **Watch out for:** if the server goes down, everything on it goes down.

### If you need a European company

Render, Railway, Fly.io and Heroku are US companies, even when your app runs in
Frankfurt. If your customers ask for a European operator,
[Scalingo](https://scalingo.com/pricing) and
[Clever Cloud](https://www.clever.cloud/pricing/) offer the same kind of
hosting. Scalingo prices per container size, and its containers never sleep. We
haven't tested either one.

## Move the app first and the database later

You don't have to move everything in one night. Render Postgres accepts
connections from outside through its
[external URL](https://render.com/docs/postgresql-creating-connecting), so the
app can move while the data stays:

1. **Write down what the export leaves out.** Render can generate a
   `render.yaml` from your services, but the file
   [contains no environment variable values](https://render.com/docs/infrastructure-as-code).
   Disk files and database rows aren't in it either.
2. **Deploy to the new host** with the database's external URL and
   `sslmode=require`. Pick a region close to the database.
3. **Test on the new address.** Send a real request, run one background job and
   ship one deliberately broken release, [as we did](#we-moved-a-render-style-app-and-then-broke-it-on-purpose).
   Time how long it takes to undo.
4. **Switch the DNS** after lowering the record's TTL the day before. Keep the
   Render service running for a day so late DNS answers still work.
5. **Move the database last,** with a dump and restore during a short write
   pause. Until then its answers leave Render's network: they are slower and
   count as Render bandwidth.

### Moving to Gregale

Gregale builds from source or your Dockerfile and sets `PORT`, as Render does,
so most web services need no code change. Settings in `render.yaml` move to
`gregale.yaml`, and the pre-deploy command becomes a release command.
[Migrate from Render](/docs/migrate-from-render) maps every setting, and
[Gregale vs Render](/vs/render) compares the two directly.

In commands, from the app's repository:

```bash
gregale deploy --dry-run
gregale deploy --name my-api --secrets-file render.env   # the service's variables, one KEY=VALUE per line
rm render.env
gregale add postgres --app my-api --region <region>
```

## Sources

Checked against each vendor's own pages on December 24, 2026:
[Render pricing](https://render.com/pricing),
[Render workspace plans](https://render.com/docs/platform-features-by-plan),
[Render outbound bandwidth](https://render.com/docs/outbound-bandwidth),
[Render free instances](https://render.com/docs/free),
[Render persistent disks](https://render.com/docs/disks),
[Render Blueprints](https://render.com/docs/infrastructure-as-code),
[Render regions](https://render.com/docs/regions),
[Railway pricing](https://railway.com/pricing),
[Railway Serverless docs](https://docs.railway.com/deployments/serverless),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io regions](https://fly.io/docs/reference/regions/),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Cloud Run locations](https://docs.cloud.google.com/run/docs/locations),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[App Platform availability](https://docs.digitalocean.com/products/app-platform/details/availability/),
[Northflank pricing](https://northflank.com/pricing),
[Heroku pricing](https://www.heroku.com/pricing/),
[Coolify pricing](https://coolify.io/pricing),
[Dokploy pricing](https://dokploy.com/pricing),
[Gregale pricing](/pricing).
The app was moved, measured and broken on Gregale's production servers on December 28, 2026.
We didn't deploy it to Render.

Related: [Render vs Railway vs Fly.io for a production API](/articles/flyio-alternatives#render-railway-or-flyio).
