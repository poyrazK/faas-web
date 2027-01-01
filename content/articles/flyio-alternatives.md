**The best Fly.io alternative depends on why you're looking. If your region is closing, compare Google Cloud Run and DigitalOcean App Platform first, because they cover most of the cities Fly.io is leaving. For Git deploys without Machines, pick Render or Railway. For your own cloud account, Northflank. For your own server, Coolify. For Firecracker isolation without running Machines yourself, Gregale. If one of Fly.io's six remaining regions suits you, staying is often less work.**

| If you need…                                                        | Start with                                              |
| ------------------------------------------------------------------- | ------------------------------------------------------- |
| A host near São Paulo, Johannesburg, Paris, Stockholm or Dallas     | [Google Cloud Run](#google-cloud-run)                   |
| A host in Sydney, Toronto or Amsterdam                              | [DigitalOcean App Platform](#digitalocean-app-platform) |
| A fixed price per service and a dashboard instead of `fly.toml`     | [Render](#render)                                       |
| Usage billing with less to configure                                | [Railway](#railway)                                     |
| Volumes, and your own AWS, Google Cloud or Azure account later      | [Northflank](#northflank)                               |
| A `Procfile` and ready-made add-ons                                 | [Heroku](#heroku)                                       |
| The most memory for a fixed price, on your own server               | [Coolify](#coolify-self-hosted)                         |
| microVM isolation, gradual releases and idle apps that stop billing | [Gregale](#gregale)                                     |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 24, 2026; the team prices on January 1, 2027._

## If your Fly.io region is closing

On December 10, 2026 Fly.io said it will go
[from 17 regions to 6](https://community.fly.io/t/2027-region-consolidation/29308).
It keeps San Jose, Ashburn, London, Frankfurt, Singapore and Tokyo. New apps can
already use [only those six](https://fly.io/docs/reference/regions/). Managed
Postgres clusters start moving on January 15, 2027 and everything else on
February 1, and Fly.io expects to finish by the end of March.

If you do nothing, your app moves to the region in the second column:

| Region closing       | Fly.io moves you to | Other hosts in or near that city                        |
| -------------------- | ------------------- | ------------------------------------------------------- |
| Amsterdam (`ams`)    | Frankfurt           | DigitalOcean, Railway, Google Cloud Run                 |
| Chicago (`ord`)      | Ashburn             | Google Cloud Run (Iowa), Render (Ohio)                  |
| Dallas (`dfw`)       | Ashburn             | Google Cloud Run                                        |
| Johannesburg (`jnb`) | Frankfurt           | Google Cloud Run                                        |
| Los Angeles (`lax`)  | San Jose            | Google Cloud Run, Railway (California)                  |
| Paris (`cdg`)        | Frankfurt           | Google Cloud Run                                        |
| São Paulo (`gru`)    | San Jose            | Google Cloud Run                                        |
| Secaucus (`ewr`)     | Ashburn             | DigitalOcean (New York), Render (Ohio, Virginia)        |
| Stockholm (`arn`)    | Frankfurt           | Google Cloud Run (Stockholm, Finland)                   |
| Sydney (`syd`)       | Singapore           | DigitalOcean, Google Cloud Run                          |
| Toronto (`yyz`)      | Ashburn             | DigitalOcean, Google Cloud Run, Gregale (near Montreal) |

Northflank also [lists regions](https://northflank.com/docs/v1/application/run/deploy-to-a-region)
in Africa, South America, Australia, Canada and the Netherlands.

Check three things before you accept the move or leave:

1. **Which regions you use.** `fly status` lists the region of every Machine,
   and volumes and databases live in one region each.
2. **Whether the data may leave the country.** A move from São Paulo to San
   Jose or from Toronto to Ashburn changes where personal data is stored. Your
   contracts may not allow that.
3. **What the extra distance costs.** It depends on what is far away from what,
   as [the test below](#what-distance-costs-a-page-with-20-queries) shows.

On December 14, 2026 a Fly.io employee [added](https://community.fly.io/t/2027-region-consolidation/29308?page=2)
that it plans to keep edges in São Paulo, Johannesburg and Sydney. Visitors there would still
connect to Fly.io nearby, but the app itself runs in one of the six regions.

### What distance costs: a page with 20 queries

If your region closes, either the app and the database move together, or only one of them does.
The difference is large. We measured it on December 29, 2026 from a laptop in Istanbul, with an
app and a PostgreSQL database in North America on Gregale, our hosting platform. The page needs
20 small queries:

| Where the 20 round trips happen                         | Time for one page (median of 5) |
| ------------------------------------------------------- | ------------------------------- |
| Between the app and its database, 15.5 ms each          | **0.6 seconds**                 |
| Between the laptop and North America, 0.31 seconds each | **6.2 seconds**                 |

In the second row each round trip is an HTTP request that asks for one item, one after another.
The first page also crosses the ocean, but only once. So a far-away app costs your visitors a
fraction of a second, and a far-away database costs them that same delay for every query. Two
rules follow from it:

- **Move the app and its database in the same week,** to the same city. Fly.io starts with Managed
  Postgres in January and with Machines in February, so check that yours aren't apart in between.
- **Count the queries on your busiest page before the move.** With two or three, you can live with
  some distance for a while. With 20, you can't.

## Other reasons teams leave Fly.io

- **You manage the Machines.** Size, count, region, volumes and restarts are yours to configure in `fly.toml`. That control is the reason many teams choose Fly.io, and it takes time that a two-person team may not have.
- **A volume lives on one server.** Fly.io [doesn't copy data between volumes](https://fly.io/docs/volumes/overview/). If that server's drive fails, you restore a snapshot or rely on replication you built.
- **Deploys replace Machines, not shares of traffic.** The default is rolling. The [canary strategy](https://fly.io/docs/launch/deploy/) checks one new Machine and then updates the rest. A release that passes its health check but returns errors still reaches everyone.
- **The next database size is a big step.** Managed Postgres starts at [$4 a month with 256 MB](https://fly.io/docs/mpg/), and the plan after that is $38.
- **A stopped Machine still bills its disk image,** at $0.15 per GB a month.
- **The fourth person changes the plan.** The Developer plan has no monthly fee and holds [up to 3 users](https://fly.io/pricing/). After that it's the Team plan: $250 a month with $150 of usage in it and no limit on people.

### When to stay on Fly.io

Stay if you run in one of the six remaining regions, start Machines from your
own code through the Machines API, or serve raw TCP or UDP traffic. Several
hosts below only take HTTP. Stay too if the bill is the reason you're looking: a
512 MB Machine that runs all month is $3.69, less than any fixed-price option on
this page. That holds for up to three people.

## At a glance

| Platform                      | Free option                                                              | Lowest paid option                                                        | How compute is billed                                                     | Idle apps                                                               |
| ----------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Gregale**                   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month              | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | By memory and time, CPU included, only while an instance runs             | Pauses about a second after its last request and stops billing          |
| **Render**                    | Free web services (512 MB) that spin down after 15 minutes idle          | Render: $7 a month, 512 MB, always on                                     | Monthly price per instance, plus a workspace plan                         | Only free web services spin down; waking takes about a minute           |
| **Railway**                   | Railway Free: $5 of usage a month                                        | Railway Hobby: $5 a month, including $5 of usage                          | By the second: $10 per GB of memory and $20 per vCPU a month              | Free services sleep; the Serverless setting sleeps a service when quiet |
| **Google Cloud Run**          | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month | No plan: pay per use                                                      | While starting, shutting down or handling a request, rounded up to 100 ms | Scales to zero; minimum instances are billed while idle                 |
| **DigitalOcean App Platform** | Static sites only (up to 3 apps)                                         | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB                  | Monthly rate per service, prorated by the second                          | Services bill at their monthly rate; only jobs bill just while they run |
| **Northflank**                | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on         | Northflank 0.5 vCPU / 1 GB plan: $12 a month                              | By the second: $0.01667 per vCPU-hour, $0.00833 per GB-hour               | Sandbox services are always on                                          |
| **Heroku**                    | None. Heroku Eco dynos are $5 a month and sleep after 30 minutes idle    | Heroku Basic dyno: $7 a month, 0.5 GB, always on                          | Monthly price per dyno                                                    | Eco dynos sleep; Basic and larger dynos run all the time                |
| **Coolify**                   | Self-host the dashboard for free on your own server                      | Coolify Cloud: $5 a month for 2 servers                                   | You pay for the server                                                    | The server bill continues while apps are idle                           |

## Read your fly.toml before you choose

Your configuration already says which hosts can work. Look for these lines:

| In your app                             | What it means for the move                 | Hosts that fit                                             |
| --------------------------------------- | ------------------------------------------ | ---------------------------------------------------------- |
| `[mounts]`                              | Files live on a volume and must be copied  | Render, Railway, Northflank, Coolify                       |
| `[processes]`                           | You run a worker next to the web process   | All of them; on Cloud Run it needs a worker pool           |
| `release_command`                       | Migrations run before each release         | Render, Railway, Heroku and Gregale, among others          |
| `auto_stop_machines`                    | You rely on idle Machines stopping         | Gregale, Google Cloud Run, Railway with Serverless         |
| `.internal` or `.flycast` names in code | Services find each other by private DNS    | Any host with private networking, after changing the names |
| `fly-replay` headers or `FLY_REGION`    | The app routes writes to one region itself | None as it is: this code has to be rewritten               |
| Calls to the Machines API               | Your product starts VMs for its users      | None as it is: stay, or look at sandbox products           |
| `[[services]]` with `protocol = "udp"`  | Traffic isn't HTTP                         | Coolify, on your own server                                |

If none of these appear in your app, almost every host here will run your
Dockerfile as it is.

## The alternatives

### Gregale

Gregale runs each app instance in its own Firecracker microVM, the same
technology as a Fly Machine, but there are no Machines for you to size, place
or restart. You deploy from source or a Dockerfile. An instance starts when a
request arrives and pauses about a second after the last one. A release moves
through 1%, 10% and 50% of traffic before it gets all of it, and goes back on
its own if 5xx errors rise, which a rolling deploy can't do.

- **Pricing:** Hobby $10, Pro $30 and Scale $99 a month, and the fourth or fortieth person adds nothing.
  Pro covers 25 apps with 1 GB each and 1,000 GB-RAM-hours. Its database can be awake about 10 hours a
  day; on Scale it can run day and night. Paused instances cost nothing, their disk included, and a
  spend cap you set stops the bill. Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month.
- **Better than Fly.io when:** you like the isolation but not the operations
  work, and want pull request previews, crons, managed PostgreSQL and object
  storage without adding tools.
- **Watch out for:** one region, near Montreal, so it only replaces Fly.io for
  users in or near North America or for work where distance doesn't matter. No
  volumes: state goes in PostgreSQL or object storage. No raw TCP or UDP. A service that
  never idles costs less on a Fly Machine. Progressive rollouts, team organizations,
  workflows and MCP hosting are in beta, managed PostgreSQL starts on Hobby, and Free allows
  one hourly cron.

### Google Cloud Run

The strongest option if you left because of a region. It runs your container in
[more than 40 regions](https://docs.cloud.google.com/run/docs/locations),
including every closing Fly.io location except the Chicago and New York areas,
where Iowa, Ohio and Virginia are the nearest. Google places and restarts the
containers, and with request-based billing an idle service costs nothing.

- **Better than Fly.io when:** you need South America, Africa or Australia, or
  want many regions without counting Machines in each one.
- **Watch out for:** your database is a separate product, with its own region
  and price. Global routing needs a load balancer that you set up.

### DigitalOcean App Platform

Runs in [12 locations](https://docs.digitalocean.com/products/app-platform/details/availability/),
including New York, Amsterdam, Toronto and Sydney, which Fly.io is closing or
which sit next to a closing region. A service is $5 a month with 512 MiB and
50 GiB of outbound traffic, so the bill doesn't move with use.

- **Better than Fly.io when:** you want one of those cities at a flat price.
- **Watch out for:** services don't scale to zero, and local files are lost on
  every deploy, with no volume to attach.

### Render

Git deploys and a dashboard in place of `fly.toml` and `flyctl`. The smallest
paid instance is $7 a month with 512 MB, and persistent disks at $0.25 per GB a
month do the job of a volume. The five regions are Oregon, Ohio, Virginia,
Frankfurt and Singapore. A second team member means a Pro workspace at $25 a
month.

- **Better than Fly.io when:** you'd rather pay a known price than tune
  Machines, and one region is enough.
- **Watch out for:** bandwidth at $0.15 per GB after the first 5 GB on a Hobby
  workspace, against $0.02 on Fly.io in North America and Europe.

### Railway

Usage billing like Fly.io's, without Machines to count: memory is $10 per GB
and CPU $20 per vCPU a month, metered by the second. Hobby is $5 a month and
includes $5 of that. It has volumes at about $0.15 per GB a month and database
templates. Its regions are California, Virginia, Amsterdam and Singapore, so it
is one of the few hosts that keeps you in Amsterdam.

- **Better than Fly.io when:** you want a canvas with the app, workers and
  databases in one place, and don't need fine control.
- **Watch out for:** an idle service bills until you turn on Serverless, and
  memory costs more than on a small Fly Machine.

### Northflank

Closest to Fly.io in range: services, jobs, databases with volumes, and a
choice between Northflank's cloud and a cluster in your own account. Rates are
by the second, and there is no seat fee. The free Sandbox runs 2 services, 2
jobs and a database without sleeping, once you add a payment method.

- **Better than Fly.io when:** you need a region Fly.io is closing and volumes
  too, or plan to run in your own cloud account.
- **Watch out for:** the smallest 1 GB plan is $12 a month, about twice a 1 GB
  Fly Machine at $6.70.

### Heroku

Nothing to place and nothing to patch: a `Procfile`, `git push` and add-ons.
Ordinary apps run in the United States or Europe; other cities need
[Private Spaces](https://devcenter.heroku.com/articles/regions). A Basic dyno is $7 a month for 0.5 GB.
Heroku says in a [December 2026 update](https://www.heroku.com/blog/an-update-on-heroku/)
that it still takes new customers who pay by card and that new Enterprise
contracts are limited.

- **Better than Fly.io when:** a specific add-on decides it.
- **Watch out for:** no volumes, and dynos
  [restart at least once a day](https://devcenter.heroku.com/articles/dyno-restarts).

### Coolify (self-hosted)

Rent a server in the city you need and Coolify gives it Git deploys, databases
and certificates. The software is free. Coolify Cloud hosts the dashboard for
$5 a month for 2 servers, plus $3 for each extra one. Because the server is
yours, volumes, TCP and UDP all work.

- **Better than Fly.io when:** the region matters more than the platform, and
  you're comfortable running Linux.
- **Watch out for:** failover, patches and backups are your job.
  [Fly.io or Hetzner for two regions and a standby](/articles/flyio-vs-hetzner-multi-region)
  shows what that involves.

## Render, Railway or Fly.io?

These three get compared most. **Render** fits if you want a fixed price for each service and the least to
learn. **Railway** fits if you want several databases next to your app and a bill that follows usage.
**Fly.io** fits if you want the lowest price for something that runs all month, or servers on more than one
continent, and don't mind a config file.

One API with 512 MB that is awake all month, the smallest paid Postgres and 100 GB of traffic out:

|             | Render, Hobby workspace | Railway Hobby                  | Fly.io    | Gregale Pro                                   |
| ----------- | ----------------------- | ------------------------------ | --------- | --------------------------------------------- |
| API         | $7                      | About $5, plus CPU             | $3.69     | In the plan                                   |
| Postgres    | $6, plus storage        | About $2.50 if it holds 256 MB | $4        | In the plan, awake up to about 10 hours a day |
| Traffic     | $14.25 for 95 GB        | $5                             | $2        | In the plan                                   |
| Plan        | $0                      | $5, all of it counted as usage | $0        | $30                                           |
| **A month** | **$27.25**              | **About $12.50, plus CPU**     | **$9.69** | **$30**                                       |
| People      | 1                       | 1 developer                    | Up to 3   | Up to 50                                      |

Traffic is half of Render's total. An API that sends small JSON answers costs about $13 there. Gregale's
number depends on how long the database is in use. One that is queried day and night needs Scale, at $99.

**With five people, three of these columns need another plan.** Render's Pro workspace adds $25 and raises the
traffic that's included from 5 GB to 25 GB, so the same stack is $49.25. Railway Pro is $20 and covers this
usage. Fly.io's Team plan is $250 and covers it too. Gregale Pro stays at $30.

- **Render or Railway?** On Render you choose a size, and that is the price. On Railway you pay for what the
  service holds in memory, so a quiet API costs less and a memory leak costs more. Railway starts MongoDB and
  MySQL in one click. Render has the stronger Postgres, with high availability and read replicas.
- **Railway or Fly.io?** Railway for the first hour, Fly.io for price and control. Fly.io's managed Postgres
  jumps from $4 to $38 a month between the small plan and 1 GB.
- **Fly.io or Render?** On Fly.io, one app can have Machines in several regions behind one address. On Render,
  each region needs its own service.

To decide in an afternoon, deploy the same branch to two of them. Time a request while the app is warm and
again after 20 minutes of quiet. Then break a release on purpose and roll it back. Prices checked on December
25, 2026.

## How to move without downtime

1. **Copy volumes first.** `fly ssh sftp get` downloads a file from a Machine.
   For a database file, make a clean copy with the database's own backup
   command, then download the copy.
2. **Export the secrets yourself.** `fly secrets list` shows names, not values,
   so collect the values from where you keep them.
3. **Deploy next to the old app** and test on the new address with real
   requests. Remove anything that reads `FLY_REGION`, `FLY_APP_NAME` or
   `.internal` names.
4. **Move the database in a write pause,** close to the new app.
5. **Change the DNS** with a low TTL and keep the Machines running for a day.

### Moving to Gregale

If the app builds from a Dockerfile, Gregale runs that image and sets `PORT`. We tried it with
Fly.io's own demo image, `flyio/hellofly`, without any change. It was live in 20 seconds,
Gregale read port 8080 from the image, and the page still said "Hello from Fly". After 11 minutes
without a visitor the app was asleep, and the next request took 1.04 seconds from Istanbul. The one
right after it, with the app awake, took 1.08.
`release_command` and health checks have direct equivalents in `gregale.yaml`,
and idle stopping is the default, so `auto_stop_machines` needs no translation.
[Migrate from Fly.io](/docs/migrate-from-fly) goes through `fly.toml` line by
line; [Gregale vs Fly.io](/vs/fly) compares the two.

In commands, from the app's repository:

```bash
gregale deploy --dry-run
gregale deploy --name my-api --secrets-file fly.env   # your secrets and fly.toml [env], one KEY=VALUE per line
rm fly.env
gregale add postgres --app my-api --region <region>
```

## Sources

Checked against each vendor's own pages on December 24, 2026:
[Fly.io region consolidation](https://community.fly.io/t/2027-region-consolidation/29308) (read again on December 29),
[Fly.io regions](https://fly.io/docs/reference/regions/),
[Fly.io pricing](https://fly.io/pricing/),
[Fly.io resource pricing](https://fly.io/docs/about/pricing/),
[Fly.io volumes](https://fly.io/docs/volumes/overview/),
[Fly.io Managed Postgres](https://fly.io/docs/mpg/),
[Fly.io deploys](https://fly.io/docs/launch/deploy/),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Cloud Run locations](https://docs.cloud.google.com/run/docs/locations),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[App Platform availability](https://docs.digitalocean.com/products/app-platform/details/availability/),
[Render pricing](https://render.com/pricing),
[Render regions](https://render.com/docs/regions),
[Railway pricing](https://railway.com/pricing),
[Railway regions](https://docs.railway.com/deployments/regions),
[Northflank pricing](https://northflank.com/pricing),
[Northflank regions](https://northflank.com/docs/v1/application/run/deploy-to-a-region),
[Heroku pricing](https://www.heroku.com/pricing/),
[Heroku regions](https://devcenter.heroku.com/articles/regions),
[Coolify pricing](https://coolify.io/pricing),
[Gregale pricing](/pricing).
