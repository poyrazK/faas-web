**The best Heroku alternative depends on what you want to change. For the same
workflow at the same kind of price, pick Render. For usage billing with databases
in one click, Railway. For the lowest price per always-on process, Fly.io. For
your own cloud account, Northflank or AWS. For the `git push` workflow on your own
server, Dokku or Coolify. To keep your `Procfile` and stop paying for idle dynos,
Gregale. If Heroku works and you pay by card, you don't have to move: it
[isn't shutting down](#is-heroku-shutting-down).**

| If you want…                                                          | Start with                                                       |
| --------------------------------------------------------------------- | ---------------------------------------------------------------- |
| The least change: Git deploys, managed Postgres, a price per instance | [Render](#render)                                                |
| Several kinds of database next to the app, paid by usage              | [Railway](#railway)                                              |
| A low price for processes that run all month, in six regions          | [Fly.io](#flyio)                                                 |
| A fixed price from $5, or a move to plain servers later               | [DigitalOcean App Platform](#digitalocean-app-platform)          |
| Containers in your own AWS, Google Cloud or Azure account             | [Northflank](#northflank)                                        |
| To pay per request, on Google Cloud                                   | [Google Cloud Run](#google-cloud-run)                            |
| Apps inside your company's AWS account                                | [AWS Elastic Beanstalk](#aws-elastic-beanstalk)                  |
| Heroku buildpacks or a dashboard on a server you own                  | [Dokku or Coolify](#dokku-and-coolify-self-hosted)               |
| Your `Procfile`, gradual releases, and no bill while apps are idle    | [Gregale](#gregale)                                              |
| HIPAA, a rare add-on, or no time to migrate                           | Stay on Heroku; see [when staying wins](#when-to-stay-on-heroku) |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 25, 2026; the team prices on January 1, 2027._

## Why teams look for a Heroku alternative

- **Every process is a dyno with a monthly price.** A web process, a worker and a
  staging copy of both are four dynos, whether or not they serve traffic.
- **There is a big step after $50.** A Standard-2X dyno with 1 GB is $50 a month.
  The next size outside a Private Space, Performance-M
  with 2.5 GB, is $250.
- **There is no free plan.** Eco dynos are $5 a month and sleep after 30 minutes
  idle. [Is Heroku free?](/articles/is-heroku-free) lists what each small plan costs.
- **A release goes to everyone at once.** Preboot, on Standard and Performance
  dynos, starts new dynos before it stops the old ones. No setting sends a small
  share of traffic first, and `heroku releases:rollback` is a command you run.
- **An old stack is about to stop building.** Apps on Heroku-22 can't be deployed
  after April 30, 2027, so they need a tested rebuild either way.

## Is Heroku shutting down?

No. On February 6, 2026, Heroku published
[An Update on Heroku](https://www.heroku.com/blog/an-update-on-heroku/), which many
people read as the end of the platform. Heroku rewrote that post on December 4,
2026 to answer customer questions. It now says:

- Heroku “is not changing” for customers who pay by card or who are on an existing
  Enterprise contract. Prices, billing and service stay the same, and Enterprise
  customers can renew and add licenses.
- New customers can still sign up and pay by card.
- New Enterprise contracts “are only available in limited cases”.
- Heroku will “continue to maintain, update and improve” the platform.

If you're a large company that needs a new Enterprise contract, talk to Heroku
before you plan around it. For everyone else there is no deadline.

The deadline that does reach running apps is the Heroku-22 stack, built on
Ubuntu 22.04. Heroku is phasing out its builds:

| Date             | What happens to an app on Heroku-22                                         |
| ---------------- | --------------------------------------------------------------------------- |
| November 1, 2026 | The first build of each app in every 30 days fails with a deprecation error |
| February 1, 2027 | The first build in every 7 days fails                                       |
| April 1, 2027    | The first build in every 24 hours fails                                     |
| April 30, 2027   | End of life: no more security updates, and only limited support             |
| May 1, 2027      | No more builds at all, including Review Apps and Heroku CI                  |

An app already running on Heroku-22 keeps running, and config vars, scaling,
restarts and one-off dynos keep working. What stops is deploying new code. To
stay on Heroku, move to Heroku-24, supported through April 2029, or Heroku-26,
supported through April 2031: `heroku stack:set heroku-24 -a your-app` sets the
stack for the next build.

### When to stay on Heroku

Stay if your app needs a signed HIPAA agreement and already runs on Shield
dynos, if you depend on an add-on that no other host offers, or if the bill is
small and nobody has time to test a move. A $7 Basic dyno is also a fair price
for an app that is busy all day.

## At a glance

| Platform                      | Free option                                                                 | Lowest paid option                                                        | How compute is billed                                                     | Idle apps                                                               |
| ----------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Heroku**                    | None                                                                        | Heroku Eco: $5 a month for a shared pool of 1,000 hours                   | Monthly price per dyno                                                    | Eco dynos sleep; Basic and larger dynos run all the time                |
| **Render**                    | Free web services (512 MB) that spin down after 15 minutes idle             | Render: $7 a month, 512 MB, always on                                     | Monthly price per instance, plus a workspace plan                         | Only free web services spin down; waking takes about a minute           |
| **Railway**                   | Railway Free: $5 of usage a month                                           | Railway Hobby: $5 a month, including $5 of usage                          | By the second: $10 per GB of memory and $20 per vCPU a month              | Free services sleep; the Serverless setting sleeps a service when quiet |
| **Fly.io**                    | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                   | By the second while a Machine runs                                        | Machines can stop or suspend when idle and start on the next request    |
| **DigitalOcean App Platform** | Static sites only (up to 3 apps)                                            | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB                  | Monthly rate per service, prorated by the second                          | Services bill at their monthly rate; only jobs bill just while they run |
| **Northflank**                | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on            | Northflank 0.5 vCPU / 1 GB plan: $12 a month                              | By the second: $0.01667 per vCPU-hour, $0.00833 per GB-hour               | Sandbox services are always on                                          |
| **Google Cloud Run**          | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month    | No plan: pay per use                                                      | While starting, shutting down or handling a request, rounded up to 100 ms | Scales to zero; minimum instances are billed while idle                 |
| **AWS Elastic Beanstalk**     | No charge for Beanstalk itself                                              | About $12 a month for one small instance, by AWS's count                  | By the AWS resources your environment runs                                | Instances bill while they run, idle or not                              |
| **Dokku, Coolify**            | Free and open source on your own server                                     | Coolify Cloud: $5 a month for 2 servers                                   | You pay for the server                                                    | The server bill continues while apps are idle                           |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | By memory and time, CPU included, only while an instance runs             | Pauses about a second after its last request and stops billing          |

## What a web process, a worker and Postgres cost

Entry prices hide the real bill, because a Heroku app is rarely one dyno. This is
one web process and one worker, 512 MB each, running all month, with the smallest
paid Postgres:

| Host                      | How it adds up                                                                                                                         |         A month |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------: |
| Fly.io                    | 2 Machines at $3.69, Managed Postgres Developer at $4                                                                                  |          $11.38 |
| DigitalOcean App Platform | 2 components at $5, development database at $7                                                                                         |             $17 |
| Heroku                    | 2 Basic dynos at $7, Postgres Essential-0 at $5                                                                                        |             $19 |
| Render                    | 2 instances at $7, Postgres at $6                                                                                                      | $20 and storage |
| Railway                   | $10 if both processes hold 512 MB all month, before CPU; Postgres bills on usage too                                                   |     $10 or more |
| Gregale                   | Pro at $30 holds both processes all month, with the database awake up to about 10 hours a day; a database that never rests needs Scale |     $30, or $99 |

Two things stand out. On fixed prices Heroku is already in the middle, so moving to
Render to save money on small dynos doesn't work. And Gregale is the wrong choice for a
worker that asks the database for jobs day and night. It pays off when the processes and the
database rest for part of the day: idle most of the time, all three fit in the $10 plan.

### For a team of five, the order changes

The table above counts machines, not people. Add the plan that five developers need, and it
looks different:

| Host         | What the team adds                                                            | A month         |
| ------------ | ----------------------------------------------------------------------------- | --------------- |
| Heroku       | Nothing: a Team holds up to 25 members. Its dynos start at Basic, without Eco | $19             |
| Railway      | Pro workspace from $20, with $20 of usage in it. Hobby is for one developer   | From $20        |
| DigitalOcean | Nothing. With the $15 Postgres in place of the development database           | $25             |
| Gregale      | Nothing: Pro holds 50 members, Scale 200                                      | $30, or $99     |
| Render       | Pro workspace at $25, because Hobby has one seat                              | $45 and storage |
| Fly.io       | Team plan from the fourth person, with $150 of usage in it                    | $250            |

So a team on Heroku already has one of the lowest bills, and Fly.io goes from nearly the lowest to the
highest. Leave for something Heroku doesn't do, such as a release that starts with 1% of the traffic and
goes back by itself. A staging copy on Heroku costs the same again: $38 for both.

Outbound traffic can decide it for apps that serve files. Render charges $0.15 per
GB after the first 5 GB on a Hobby workspace, Railway $0.05 per GB, and Fly.io
$0.02 per GB in North America and Europe.

## What replaces each part of your Heroku app

Run `heroku ps`, `heroku addons` and `cat Procfile`, then check every line against
the host you like:

| On Heroku              | Where it goes                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `web:`                 | A web service on any host. It must listen on `PORT` and `0.0.0.0`, as it does on Heroku                                                                       |
| `worker:`              | A background worker on Render, a second service on Railway, a process group on Fly.io, a worker component on App Platform, a service without ports on Gregale |
| `release:`             | A pre-deploy command on Render and Railway, `release_command` on Fly.io, a pre-deploy job on App Platform. Gregale reads the line as it is                    |
| Heroku Scheduler       | Cron jobs on Render (from $1 a month), Railway and App Platform; crons that call a route on Gregale                                                           |
| Heroku Postgres        | Managed Postgres on every host here except Coolify and Dokku, where you run it yourself                                                                       |
| Key-Value Store        | Render Key Value from $10 a month, Redis on Railway in one click. Gregale has no managed Redis on general release, so keep an outside one                     |
| Review apps            | Pull request previews on Render, Railway, Northflank and Gregale                                                                                              |
| Other add-ons          | Open an account with the add-on's own company and copy the new credentials                                                                                    |
| Code that reads `DYNO` | Nothing sets it elsewhere. Use a variable of your own                                                                                                         |

## The alternatives

### Render

The closest like-for-like move: Git deploys, managed Postgres, preview
environments and a fixed monthly price per instance, so a $7 Basic dyno (0.5 GB)
maps to a $7 Render instance with 512 MB. The sizes between small and large are
where it wins: 2 GB is $25 a month on Render, while Heroku goes from $50 for 1 GB to
$250 for 2.5 GB. A new deploy takes all traffic once it is healthy, and rolling
back is manual, as on Heroku.

- **Better than Heroku when:** you need 2 to 8 GB of memory, a persistent disk
  ($0.25 per GB a month) or free static sites.
- **Watch out for:** a team needs the Pro workspace at $25 a month plus compute, and
  a free Render Postgres database expires after 30 days.

### Railway

Where Heroku sells databases as add-ons, Railway puts Postgres, Redis, MySQL or
MongoDB next to your app in one click. It bills for the memory and CPU a process
uses instead of the size you picked. Railway Hobby is $5 a month and includes $5 of
usage. Rolling back is manual.

- **Better than Heroku when:** your processes use much less than their dyno size,
  or you want volumes for files that survive restarts.
- **Watch out for:** a memory leak raises the bill, and an idle service keeps
  billing until you turn on Serverless.

### Fly.io

Replaces dynos with Firecracker microVMs, called Machines. A Machine with 512 MB is
$3.69 a month, about half a Basic dyno. Configuration lives in `fly.toml` rather
than a `Procfile`, and you decide where each Machine runs. Deploys are rolling, or a
canary that health-checks one new Machine before it replaces the rest.

- **Better than Heroku when:** you run several small processes all month, or want
  control over each Machine.
- **Watch out for:** Fly.io is
  [closing 11 of its 17 regions](/articles/flyio-alternatives#if-your-flyio-region-is-closing)
  in early 2027. It keeps San Jose, Ashburn, London, Frankfurt, Singapore and Tokyo.

### DigitalOcean App Platform

Keeps Heroku's fixed monthly price at a lower entry point: a service is $5 a month
for 1 shared vCPU and 512 MiB with 50 GiB of traffic, and a development database is
$7. Plans with dedicated CPUs can scale on their own.

- **Better than Heroku when:** you want a flat bill, or expect to move parts of the
  app to Droplets and managed databases later.
- **Watch out for:** nothing scales to zero, and there is no volume to attach.

### Northflank

A container platform for services, jobs and databases that runs on Northflank's own
cloud or in a cluster in your own cloud account. The free Sandbox covers 2
services, 2 jobs and 1 database without sleeping, once you add a payment method.
There is no fee per seat.

- **Better than Heroku when:** a customer asks you to run the app in their cloud, or
  you outgrow a shared platform and want to keep the same tool.
- **Watch out for:** more settings to learn than on Heroku, and no `Procfile`
  tradition: you define each service.

### Google Cloud Run

Charges for the time spent on requests instead of per dyno, after a monthly free
allowance, and scales to zero. Databases, queues and networking are separate Google
Cloud products that you connect yourself. You can move a share of traffic to a new
revision by hand.

- **Better than Heroku when:** traffic comes in bursts and your data is already on
  Google Cloud.
- **Watch out for:** a worker that runs all the time needs a worker pool, a separate
  Cloud Run resource, and Cloud SQL bills around the clock.

### AWS Elastic Beanstalk

AWS's own PaaS: upload your code and it runs on EC2 instances in your account.
Beanstalk has no charge of its own. AWS estimates about $12 a month for the smallest
setup with one instance and no load balancer.

- **Better than Heroku when:** security or purchasing rules say the app has to live in
  your AWS account.
- **Watch out for:** you now own instance sizes, networking and the database
  separately. If you ship containers,
  [Amazon ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html)
  sets up Fargate, a load balancer and a URL from an image.

### Dokku and Coolify (self-hosted)

Dokku is an open-source PaaS that calls itself an alternative to Heroku: you
`git push` to your own server and it builds the app with Heroku buildpacks. Coolify
does the same from a web dashboard, with one-click databases. Coolify Cloud runs the
dashboard for you at $5 a month for 2 servers, plus $3 for each extra one.

- **Better than Heroku when:** you have many small apps and one person who is happy to
  run a server.
- **Watch out for:** backups, security updates and the 2 a.m. outage are yours.

### Gregale

Keeps the Heroku workflow and changes the bill and the release. Each app instance
runs in its own Firecracker microVM and pauses about a second after its last
request. Every production release goes to 1% of traffic, then 10%, 50% and 100%, and
rolls back on its own if 5xx errors rise. Managed PostgreSQL, object storage, crons
and a preview environment for every pull request are built in.

- **Pricing:** Hobby $10, Pro $30 and Scale $99 a month, with no charge per person. Pro covers 25 apps
  with 1 GB each and 1,000 GB-RAM-hours, and its database can be awake about 10 hours a day. Scale
  keeps one awake day and night. An idle app uses none of the allowance, and a spend cap you set stops
  any overage. Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month.
- **Better than Heroku when:** you have several apps that are quiet most of the day, or
  you want a bad release to undo itself. Gregale reads the same `Procfile`, including
  its release command, and builds Node, Python and Go from source without a
  Dockerfile.
- **Watch out for:** one region today, near Montreal; no add-on marketplace; no
  durable local disk, so state goes in managed PostgreSQL or object storage.
  Progressive rollouts, team organizations, workflows and MCP hosting are in beta, managed PostgreSQL
  starts on Hobby, and Free allows one hourly cron.

## How to move off Heroku without losing data

The app is the easy part. The database, the workers and the clock are where moves go
wrong:

1. **Run a copy first.** Restore a recent Heroku backup into the new database and
   deploy the app next to the old one. Test on the new address, with outgoing email
   and payments switched to test mode.
2. **Lower the DNS TTL** to 5 minutes a day before the switch.
3. **Stop writes.** `heroku maintenance:on` shows visitors a maintenance page, and
   `heroku ps:scale worker=0` stops the workers. Turn off Heroku Scheduler too.
4. **Copy the final data.** Take a new dump, restore it, and compare row counts of your
   biggest tables.
5. **Start workers and crons on the new host only.** Two sets running at once send
   every email twice.
6. **Change the DNS,** watch errors for a day, and keep the Heroku app scaled down for
   a week before you delete it.

A queue in Redis needs its own decision: let the old workers empty it before step 3,
or accept that waiting jobs are lost.

On Heroku Postgres 15? Heroku starts forced upgrades on January 28, 2027 and deletes
what is left on February 28.
[Heroku Postgres 15 EOL: upgrade or migrate](/articles/heroku-postgres-15-eol-migration-guide)
has a tested `pg_restore` of a `241 MB` database with `1.1M` rows. For apps with worker
dynos and Heroku Scheduler,
[Railway vs Heroku for workers and scheduled jobs](/articles/railway-vs-heroku-workers-scheduled-jobs)
tests what each platform's shutdown window does to jobs during a deploy.

## Moving from Heroku to Gregale

Usually no code changes: `web:` is the start command, `release:` runs before the new
version takes traffic, and config vars become environment variables and secrets. See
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
We didn't test an app with a database or workers that day.

In commands, from the app's repository:

```bash
gregale deploy --dry-run
heroku config --json --app my-heroku-app \
  | jq -r 'to_entries[] | "\(.key)=\(.value)"' > heroku.env
gregale deploy --name my-api --secrets-file heroku.env
rm heroku.env
gregale app health my-api --errors
```

## Sources

Checked against each vendor's own pages on December 25, 2026:
[Heroku pricing](https://www.heroku.com/pricing/),
[An update on Heroku](https://www.heroku.com/blog/an-update-on-heroku/),
[Heroku preboot](https://devcenter.heroku.com/articles/preboot),
[Heroku releases](https://devcenter.heroku.com/articles/releases),
[Heroku-22 end-of-life FAQ](https://help.heroku.com/NQNCQTEJ/heroku-22-end-of-life-faq),
[Heroku stacks](https://devcenter.heroku.com/articles/stack),
[Render pricing](https://render.com/pricing),
[Render free instances](https://render.com/docs/free),
[Railway pricing](https://railway.com/pricing),
[Railway Free plan](https://docs.railway.com/pricing/free-trial),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io Managed Postgres](https://fly.io/docs/mpg/),
[Fly.io deploys](https://fly.io/docs/launch/deploy/),
[Northflank pricing](https://northflank.com/pricing),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[AWS Elastic Beanstalk pricing](https://aws.amazon.com/elasticbeanstalk/pricing/),
[Dokku](https://dokku.com/),
[Coolify pricing](https://coolify.io/pricing),
[Gregale pricing](/pricing).

If you have decided to leave, [move to Gregale while the old host keeps running](/solutions/move-to-gregale).
