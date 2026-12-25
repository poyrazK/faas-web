**Pick Render if you want a fixed price for each service and the least to learn. Pick
Railway if you want several databases next to your app and a bill that follows usage. Pick
Fly.io if you want the lowest price for something that runs all month, or servers on more
than one continent, and don't mind a config file. For one small API with Postgres and 100 GB of
traffic, that comes to about $27 on Render, $13 on Railway and $10 on Fly.io.**

| Your situation                                       | Pick                                                                             |
| ---------------------------------------------------- | -------------------------------------------------------------------------------- |
| First production app, nobody wants to run servers    | [Render](#render)                                                                |
| API, worker, Postgres and Redis in one project       | [Railway](#railway)                                                              |
| The lowest bill for an always-on container           | [Fly.io](#flyio)                                                                 |
| Users in America, Europe and Asia                    | [Fly.io](#flyio), or Render with one service in each region                      |
| Lots of downloads or images                          | [Fly.io](#flyio): traffic is $0.02 per GB in North America and Europe            |
| A bill that never moves                              | [Render](#render)                                                                |
| An API that is idle most of the day                  | [Railway](#railway) with Serverless on, or [Gregale](#gregale-the-fourth-option) |
| Releases that go back by themselves when errors rise | None of the three; [Gregale](#gregale-the-fourth-option) does this               |

_Gregale publishes this page. Every price names its vendor and comes from that
vendor's own pricing page or docs, checked on December 25, 2026._

## Render, Railway and Fly.io side by side

|                         | Render                                              | Railway                                         | Fly.io                                                               |
| ----------------------- | --------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| How you deploy          | Connect a Git repository                            | Connect a repository, or run `railway up`       | `fly launch`, then `fly deploy` with a `fly.toml`                    |
| What you pay for        | A monthly price per instance, plus a workspace plan | Memory and CPU each service uses, by the second | The size of each Machine, by the second while it runs                |
| 512 MB, awake all month | $7                                                  | About $5 of memory, plus CPU                    | $3.69                                                                |
| 2 GB                    | $25, with 1 CPU                                     | About $20 of memory, plus CPU                   | Depends on the CPU you pair it with                                  |
| Plan fee                | Hobby $0, Pro $25, Scale $499                       | Hobby $5, Pro $20, both given back as usage     | None on Developer; Team is $250 with $150 of usage                   |
| Postgres                | From $6 (256 MB), plus $0.30 per GB                 | One click, billed like any service              | From $4 (256 MB, storage included); 1 GB is $38                      |
| Redis                   | Key Value, 256 MB from $10                          | One click, billed like any service              | You run it, or use a partner's                                       |
| Traffic out             | 5 GB on Hobby or 25 GB on Pro, then $0.15 per GB    | $0.05 per GB                                    | $0.02 per GB in North America and Europe                             |
| Disk                    | $0.25 per GB                                        | About $0.15 per GB                              | $0.15 per GB, attached to one Machine                                |
| Regions                 | 5: Oregon, Ohio, Virginia, Frankfurt, Singapore     | 4: California, Virginia, Amsterdam, Singapore   | 6 that stay: San Jose, Virginia, London, Frankfurt, Singapore, Tokyo |
| Cron jobs               | A service type, from $1 a month                     | A schedule on a service                         | You set up a scheduled Machine or run cron in the app                |
| Idle services           | Only free ones sleep                                | Sleep after 5 to 10 minutes with Serverless on  | Stop or suspend, and start on the next request                       |
| A bad release           | Takes all traffic once healthy; you roll back       | The same                                        | Rolling by default; `canary` checks one Machine first                |

## What one small app costs on each

One API with 512 MB that is awake all month, the smallest paid Postgres and 100 GB of
traffic out:

|             | Render, Hobby workspace | Railway Hobby                  | Fly.io    | Gregale Hobby                   |
| ----------- | ----------------------- | ------------------------------ | --------- | ------------------------------- |
| API         | $7                      | About $5, plus CPU             | $3.69     | $8.54 over the plan's allowance |
| Postgres    | $6, plus storage        | About $2.50 if it holds 256 MB | $4        | Included                        |
| Traffic     | $14.25 for 95 GB        | $5                             | $2        | Included, up to 100 GiB         |
| Plan        | $0                      | $5, all of it counted as usage | $0        | $10                             |
| **A month** | **$27.25**              | **About $12.50, plus CPU**     | **$9.69** | **$18.54**                      |

The last column is one app on Gregale Hobby: $10 a month for 5 apps, so four more fit in the
same plan fee.

Traffic is half of Render's total, so for an API that sends small JSON answers Render drops
to about $13. Gregale is the one that changes with sleep: the same API costs $10 if it
sleeps for about half the month.

For a team, look at the plan row again. Render Pro and Railway Pro both include unlimited
members, at $25 and $20 a month.

## Railway or Render?

**Render if you want to read the bill in advance; Railway if you want to add things
quickly.** On Render you choose a size, and that is the price. On Railway you choose a
limit, and you pay for what the service holds, so a quiet Node.js API with 150 MB in memory
costs less than its Render copy, and a memory leak costs more. Railway starts MongoDB and
MySQL in one click, which Render doesn't offer as managed services. Render has the calmer
database: backups to a point in time, high availability and read replicas are options you
switch on.

## Is Fly.io better than Railway?

**For price and control, yes. For the first hour, no.** Fly.io charges less for memory that
is always on and for traffic, and you decide where each Machine runs. But you write a
`fly.toml`, size Machines and look after volumes, which live on one server each. Railway
reads your repository and connects the database for you. Fly.io's managed Postgres also
jumps from $4 to $38 a month between the small plan and 1 GB.

## Fly.io or Render?

**Render for one region and a team that wants to forget about it; Fly.io for the rest.**
Render's five regions each need their own service, and nothing spreads one service over
several. On Fly.io one app can have Machines in several regions behind one address. Check
the list first: Fly.io is
[closing 11 of its 17 regions](/articles/flyio-alternatives#if-your-flyio-region-is-closing)
by the end of March 2027, among them the ones in South America, Africa and Australia.

## Which of them has a free plan?

All three, and none is meant for production:

- **Render** gives a web service 750 free hours a month. It spins down after 15 minutes
  without traffic and takes about a minute to wake. A free Postgres expires after 30 days.
- **Railway** gives $5 of usage every month for one project with up to 3 services. Free
  services sleep, and there are no custom domains. New accounts also get a one-time $5 for
  30 days.
- **Fly.io** gives $5 of usage a month once you add a card, for up to 3 Machines.

## Render

The closest to the old Heroku way of working. You connect a repository, choose an instance
and get a URL. Workers, cron jobs, static sites, Postgres and Key Value are all in the same
dashboard, and `render.yaml` keeps the setup in Git.

- **Good at:** steady production services, and Postgres you don't think about.
- **Watch out for:** traffic at $0.15 per GB, and the step from $7 for 512 MB to $25 for
  2 GB.

## Railway

A canvas with your services and databases on it, connected by lines. Each pull request can
get its own copy of the project. The bill is the sum of memory, CPU, disk and traffic.

- **Good at:** projects with many parts, and moving fast.
- **Watch out for:** services run and bill all day unless you turn on Serverless, and a
  request that wakes one has to wait. Set a usage limit on the first day.

## Fly.io

Your container becomes a small virtual machine, called a Machine, that starts in a chosen
region. You can stop it, clone it, give it a volume or let the proxy start it on demand.

- **Good at:** low prices, WebSockets, and apps near their users.
- **Watch out for:** a volume belongs to one Machine on one server, so run at least two
  copies and replicate the data yourself, or use Managed Postgres.

## Gregale, the fourth option

Our own platform, for backends that are quiet much of the time. An instance pauses about a
second after its last request and isn't billed while paused. Each release gets 1% of
traffic, then 10%, 50% and 100%, and goes back by itself if the new version returns more
5xx errors, crashes or slows down (in beta).

- **Pricing:** Hobby is $10 a month for 5 apps with 512 MB each and 200 GB-RAM-hours, with one managed PostgreSQL database and a 7-day restore window. Pro is $30 and Scale is $99.
  More compute costs $0.05 per GB-RAM-hour, up to a spend cap you set.
- **Good at:** several small APIs with Postgres on one bill, and releases nobody has to
  watch. [Canary deploys](/articles/canary-deploys) shows how the steps work.
- **Watch out for:** one region, near Montreal, and no local disk. There is no managed MySQL
  or MongoDB, and managed Redis isn't generally available yet. If the API is busy day and
  night, Fly.io and Railway cost less.

```bash
gregale deploy --name my-api
gregale release wait latest --app my-api --rollout --progress   # print each traffic step until 100%
gregale rollback my-api                                          # back to the previous release
```

## How to decide in an afternoon

1. Read last month's traffic and memory from the host you use now, and put them in the
   table above.
2. Deploy the same branch to two of the three. Every one can start a small app within its
   free usage.
3. Time a request from where your users are, once warm and once after 20 minutes of quiet.
4. Break a release on purpose and roll it back. The one where that felt easy is the one to
   keep.

For one platform in depth, see [Gregale vs Render](/vs/render),
[Gregale vs Railway](/vs/railway) and [Gregale vs Fly.io](/vs/fly). To look beyond these
three, see [Render alternatives](/articles/render-alternatives),
[Railway alternatives](/articles/railway-alternatives) and
[Fly.io alternatives](/articles/flyio-alternatives).

## Sources

Checked against each vendor's own pages on December 25, 2026:
[Render pricing](https://render.com/pricing),
[Render free instances](https://render.com/docs/free),
[Render regions](https://render.com/docs/regions),
[Railway pricing](https://railway.com/pricing),
[Railway regions](https://docs.railway.com/reference/regions),
[Railway Serverless guide](https://railway.com/guides/cut-idle-costs-serverless),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io Managed Postgres](https://fly.io/docs/mpg/),
[Fly.io deploys](https://fly.io/docs/launch/deploy/),
[Gregale pricing](/pricing).
