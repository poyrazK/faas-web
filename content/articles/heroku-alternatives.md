**The main Heroku alternatives in 2026 are Render, Railway, Fly.io,
Northflank, Google Cloud Run, DigitalOcean App Platform and Gregale, plus AWS
Elastic Beanstalk and self-hosted Dokku or Coolify.** For the
least change from Heroku, Render keeps the same shape: Git deploys, managed
Postgres and a fixed monthly price per instance, with a $7 Starter instance in
place of a $7 Basic dyno. Railway swaps database add-ons for one-click
Postgres, Redis, MySQL and MongoDB, billed by usage. Fly.io trades dynos for
Machines you place in many regions. Cloud Run is the pick for teams already on
Google Cloud. Gregale keeps the `Procfile` workflow but drops the per-dyno
bill: apps stop billing when idle, each in its own microVM, and releases roll
out gradually and roll back on their own. [What is PaaS?](/articles/what-is-paas)
explains what a platform like Heroku does for you and how it differs from
IaaS and serverless.

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on November 24, 2026. Heroku’s 2026 update
and its stack dates were checked again on December 4, 2026. Dokku, Coolify,
AWS Elastic Beanstalk and Fly.io's free plan were checked on December 6, 2026._

## Why teams look for a Heroku alternative

- **Heroku is in sustaining mode.** In February 2026 Heroku moved to a
  sustaining engineering model focused on stability, security, reliability and
  support, so teams planning years ahead are weighing where new features will
  come from. [It isn’t shutting down](#is-heroku-shutting-down), but apps on
  the Heroku-22 stack face build deadlines.
- **There is no free plan.** Heroku Eco dynos are $5 a month and sleep after
  30 minutes idle; a Basic dyno is $7 a month for 0.5 GB, always on.
  [Is Heroku free?](/articles/is-heroku-free) covers what the cheapest plans
  cost and the free hosts to use instead.
- **Each process is a dyno with a monthly price.** Every web and worker
  process is billed as its own dyno, whether or not it is serving traffic.
- **Rolling back is manual.** Preboot (on Standard and Performance dynos)
  starts new dynos before stopping old ones, but there is no gradual
  percentage rollout, and `heroku releases:rollback` is a command you run.

## Is Heroku shutting down?

No. On February 6, 2026, Heroku said in
[An Update on Heroku](https://www.heroku.com/blog/an-update-on-heroku/) that it
is moving to a sustaining engineering model focused on “stability, security,
reliability, and support.” Customers who pay by card, new and existing, kept
the same pricing, billing and service. Existing enterprise contracts are
honored, but new customers can no longer sign one. Heroku named no end date
for the platform and hadn’t announced one by December 4, 2026, and it still
ships updates: in November 2026 it made Node.js 26 and Python 3.15 the default
versions.

The deadline that does reach running apps is the Heroku-22 stack, built on
Ubuntu 22.04. Heroku deprecated it on May 20, 2026 and is phasing out its
builds:

| Date             | What happens to an app on Heroku-22                                         |
| ---------------- | --------------------------------------------------------------------------- |
| November 1, 2026 | The first build of each app in every 30 days fails with a deprecation error |
| February 1, 2027 | The first build in every 7 days fails                                       |
| April 1, 2027    | The first build in every 24 hours fails                                     |
| April 30, 2027   | End of life: no more security updates, and only limited support             |
| May 1, 2027      | No more builds at all, including Review Apps and Heroku CI                  |

An app already running on Heroku-22 keeps running, and config vars, scaling,
restarts and one-off dynos keep working. What stops is deploying new code,
and Heroku says the May 1 date has no exceptions. To stay on Heroku, move to
Heroku-24, the default stack, supported through April 2029, or Heroku-26,
supported through April 2031: `heroku stack:set heroku-24 -a your-app` sets
the stack for the next build. Either way the app gets a rebuild you have to
test, which makes it a natural point to compare hosts.

## At a glance

| Platform                         | Free option                                                                 | Cheapest paid option                                            | How compute is billed                                                     | Idle apps                                                               |
| -------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Gregale**                      | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps                           | By memory and time, CPU included, only while an instance runs             | Pauses about a second after its last request and stops billing          |
| **Render**                       | Free web services (512 MB) that spin down after 15 minutes idle             | Render Starter: $7 a month, 512 MB, always on                   | Monthly price per instance, plus a workspace plan                         | Only free web services spin down; waking takes about a minute           |
| **Railway**                      | Railway Free: $5 of usage a month                                           | Railway Hobby: $5 a month, including $5 of usage                | By the second: $10 per GB of memory and $20 per vCPU a month              | Free services sleep; the Serverless setting sleeps a service when quiet |
| **Fly.io**                       | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB         | By the second while a Machine runs                                        | Machines can stop or suspend when idle and start on the next request    |
| **Northflank**                   | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on            | Northflank 0.5 vCPU / 1 GB plan: $12 a month                    | By the second: $0.01667 per vCPU-hour, $0.00833 per GB-hour               | Sandbox services are always on                                          |
| **Google Cloud Run**             | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month    | No plan: pay per use                                            | While starting, shutting down or handling a request, rounded up to 100 ms | Scales to zero; minimum instances are billed while idle                 |
| **DigitalOcean App Platform**    | Static sites only (up to 3 apps)                                            | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB        | Monthly rate per service, prorated by the second                          | Services bill at their monthly rate; only jobs bill just while they run |
| **Dokku, Coolify (self-hosted)** | Free and open source (you pay for your servers)                             | Coolify Cloud: $5 a month for 2 servers, plus your server bills | Fixed monthly bill for each server you rent                               | Always running on your servers                                          |
| **AWS Elastic Beanstalk**        | No charge for Beanstalk itself                                              | The EC2 instances and other AWS resources it creates            | By the AWS resources your environment runs                                | Instances bill while they run, idle or not                              |

## The alternatives

### Gregale

Keeps the Heroku workflow and changes the bill and the release. Instead of a
dyno priced by the month, each app instance runs in its own Firecracker
microVM and pauses about a second after its last request. Every production
release goes to 1% of traffic, then 10%, 50% and 100%, and rolls back on its
own if 5xx errors rise, where `heroku releases:rollback` is a command you run.
Managed PostgreSQL, object storage, crons, workflows and MCP servers are built
in, with a preview environment for every pull request.

- **Pricing:** Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a
  month, and stops at the allowance rather than billing you. Paid plans are
  Hobby $10, Pro $30 and Scale $99 a month; Hobby covers 5 apps with 512 MB
  each and 200 GB-RAM-hours. An idle app uses none of the allowance, and a
  spend cap you set stops any overage.
- **Better than Heroku when:** you want to keep the Heroku workflow without
  the per-dyno bill. Gregale reads the same `Procfile`, including its release
  command, builds Node, Python and Go from source without a Dockerfile, turns
  Heroku Scheduler jobs into crons and worker dynos into background services,
  and adds gradual releases with automatic rollback.
- **Watch out for:** one region today; no add-on marketplace; no durable local
  disk, so state goes in managed PostgreSQL or object storage. An app busy
  around the clock can cost less on a $7 Heroku Basic dyno. Progressive
  rollouts, jobs, workflows and MCP hosting are in beta, managed PostgreSQL starts on Hobby, and Free allows one hourly cron.

### Render

The closest like-for-like move: Git deploys, managed Postgres, preview
environments and a fixed monthly price per instance, so a $7 Basic dyno (0.5
GB) maps to a $7 Render Starter instance (512 MB, 0.5 CPU). Render's free web
services cost nothing, unlike $5 Eco dynos, but they spin down after 15
minutes rather than 30 and take about a minute to wake, and a free Render
Postgres database expires after 30 days. As on Heroku, there is no gradual
rollout: a new deploy takes all traffic once healthy, and rolling back is
manual.

- **Better than Heroku when:** you want the closest match to Heroku's model,
  with a persistent disk option (Render charges $0.25 per GB a month) and free
  static sites.

### Railway

Where Heroku sells databases as add-ons, Railway adds Postgres, Redis, MySQL
or MongoDB to a project in one click. It bills by the second instead of per
dyno: Railway Hobby is $5 a month including $5 of usage, then $10 per GB of
memory and $20 per vCPU a month. Free services sleep when idle, and Railway's
Serverless setting sleeps a service 5 to 10 minutes after its last outbound
traffic. Rolling back is manual, as on Heroku.

- **Better than Heroku when:** you want several kinds of database next to your
  app in one click, or volumes for files that survive restarts (Railway
  charges $0.15 per GB a month).

### Fly.io

Replaces dynos with Firecracker microVMs, called Machines, that you place in
many regions. Machines bill by the second while they run, from $2.19 a month
for a shared-cpu-1x with 256 MB, and can stop or suspend when idle, where a
Basic dyno runs all the time. Configuration lives in `fly.toml` rather than a
`Procfile`. Deploys are rolling, or a canary that health-checks one new
Machine before replacing the rest.

- **Better than Heroku when:** your users are spread across continents, or you
  want low-level control over each Machine.

### Northflank

A container platform for services, jobs and databases that runs on
Northflank's own cloud or in a cluster in your own cloud account. Unlike
Heroku, it has a free tier: the Sandbox covers 2 services, 2 jobs and 1
database, always on. Paid usage is billed by the second; a 0.5 vCPU, 1 GB plan
is $12 a month.

- **Better than Heroku when:** you want the option of moving workloads into
  your own cloud account later, with the same tool.

### Google Cloud Run

Charges per request instead of per dyno per month, after a monthly free tier,
and scales to zero when traffic stops. There is no add-on marketplace:
databases, queues and networking are separate Google Cloud products that you
connect yourself. Unlike Heroku, you can move a share of traffic to a new
revision, by hand or in canary phases with Cloud Deploy.

- **Better than Heroku when:** you already run on Google Cloud, or you'd
  rather pay per request than per dyno.

### DigitalOcean App Platform

Keeps Heroku's fixed monthly price at a lower entry point: a service is $5 a
month for 1 shared vCPU and 512 MiB, against $7 for a Basic dyno, prorated by
the second, and a development database is $7 a month. Its free tier covers
static sites only.

- **Better than Heroku when:** you want a similar fixed-price model at a lower
  entry price, or you already use DigitalOcean Droplets or managed databases.

### Dokku and Coolify (self-hosted)

Dokku is an open-source PaaS that calls itself an alternative to Heroku: you
`git push` to your own server, it builds the app with Heroku buildpacks and
runs it in containers. Coolify does the same from a web dashboard, with
one-click databases. Both are free to self-host; Coolify Cloud runs the
dashboard for you at $5 a month for 2 servers, plus $3 for each additional
server. Either way, you rent, pay for and patch the servers.

- **Better than Heroku when:** you want the Heroku `git push` workflow on a
  server of your own and are happy to run that server.

### AWS Elastic Beanstalk

AWS's own PaaS: upload your code and it runs the app on a single EC2 instance
or an Auto Scaling group in your AWS account. Beanstalk itself has no charge;
you pay for the EC2 instances and other AWS resources it creates, and they bill
while they run.

- **Better than Heroku when:** your company already runs on AWS and you want
  apps inside your own AWS account, next to RDS and your other services.

## How to choose

- **Least change from Heroku, same $7 entry price:** Render.
- **One-click databases instead of add-ons, billed by usage:** Railway.
- **Users on several continents:** Fly.io or Google Cloud Run.
- **A path into your own cloud account:** Northflank.
- **Already on Google Cloud or DigitalOcean:** Cloud Run or App Platform.
- **The `git push` workflow on your own server:** Dokku or Coolify.
- **Apps inside your own AWS account:** AWS Elastic Beanstalk.
- **Keep your `Procfile`, drop the per-dyno bill, and get gradual releases
  with automatic rollback:** Gregale.

## Moving from Heroku to Gregale

Usually no code changes: Gregale reads your `Procfile` (`web:` is the start
command, `release:` runs before the new version takes traffic), takes config
vars as environment variables and secrets, and builds from source. See
[Migrate from Heroku](/docs/migrate-from-heroku) and the
[Gregale vs Heroku comparison](/vs/heroku).

On December 4, 2026 we deployed Heroku’s own sample app,
[heroku/node-js-getting-started](https://github.com/heroku/node-js-getting-started),
with `gregale deploy` and no changes. Gregale found the `web` command in the
`Procfile`, picked Node.js 22 from the `engines` field in `package.json`, and
served the app 88 seconds after the deploy started, build included. On a
512 MB instance, a parked app restored in 56 to 83 ms and sent its first byte
169 to 200 ms after the request reached Gregale (6 runs), and a cold boot
took 0.66 to 0.74 seconds to the first passing readiness check (3 runs).
Apps that switch production settings on Heroku’s `DYNO` variable, as Heroku’s
Python sample app does, need a variable of your own instead.

In commands, from the app's repository:

```bash
gregale deploy --dry-run
heroku config --json --app my-heroku-app \
  | jq -r 'to_entries[] | "\(.key)=\(.value)"' > heroku.env
gregale deploy --name my-api --secrets-file heroku.env
rm heroku.env
gregale app health my-api --errors
```

Running on Heroku Postgres 15 before the January 28, 2027 forced upgrades or February 28, 2027 deletion? See [Heroku Postgres 15 EOL: upgrade or migrate](/articles/heroku-postgres-15-eol-migration-guide) for the verified `241 MB` (`1.1M`-row) zero-laptop `pg_restore` path.

## Sources

Checked against each vendor's own pages on November 24, 2026, and the
Heroku-22 FAQ, Heroku stacks page and Dev Center changelog on December 4,
2026, and Dokku, Coolify, AWS Elastic Beanstalk and the Fly.io free plan on
December 6, 2026:
[Heroku pricing](https://www.heroku.com/pricing/),
[An update on Heroku](https://www.heroku.com/blog/an-update-on-heroku/),
[Heroku preboot](https://devcenter.heroku.com/articles/preboot),
[Heroku releases](https://devcenter.heroku.com/articles/releases),
[Heroku-22 end-of-life FAQ](https://help.heroku.com/NQNCQTEJ/heroku-22-end-of-life-faq),
[Heroku stacks](https://devcenter.heroku.com/articles/stack),
[Heroku Dev Center changelog](https://devcenter.heroku.com/changelog),
[Render pricing](https://render.com/pricing),
[Render free instances](https://render.com/docs/free),
[Railway pricing](https://railway.com/pricing),
[Railway Serverless guide](https://railway.com/guides/cut-idle-costs-serverless),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io deploys](https://fly.io/docs/launch/deploy/),
[Northflank pricing](https://northflank.com/pricing),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Cloud Run traffic migration](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Dokku](https://dokku.com/),
[Coolify pricing](https://coolify.io/pricing),
[AWS Elastic Beanstalk pricing](https://aws.amazon.com/elasticbeanstalk/pricing/),
[Gregale pricing](/pricing).

For apps with worker dynos and Heroku Scheduler, [Railway vs Heroku for workers and scheduled jobs](/articles/railway-vs-heroku-workers-scheduled-jobs) tests what each platform's shutdown window does to jobs during a deploy.
