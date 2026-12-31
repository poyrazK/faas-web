**For a team of four running an API, a worker and Postgres in production
and staging, our model comes to about $20 a month on Railway Pro, $65 on
Render's Pro workspace, and about $91 on Vercel Pro before the database. On
Gregale it is $30 if the databases can sleep part of the day, and about $100
if the worker polls Postgres around the clock. What separates the platforms is
how each one charges for people, for the staging copy and for a database that
never sleeps.**

| Team of 4, production and staging, a month | Platform fee and seats  | Compute and databases                               | Total                                    |
| ------------------------------------------ | ----------------------- | --------------------------------------------------- | ---------------------------------------- |
| Railway Pro                                | $20, unlimited seats    | About $16, inside the $20 included                  | About $20                                |
| Gregale Pro, databases that sleep          | $30, 50 seats included  | Inside the plan, up to 10 database hours a day      | $30                                      |
| Gregale Scale, a worker that always polls  | $99, 200 seats included | About $1 of database compute over the plan          | About $100                               |
| Render, Pro workspace                      | $25, unlimited users    | $40                                                 | $65                                      |
| Vercel Pro                                 | $80 for 4 seats         | Daemons $30.96, over the $20 credit, plus functions | $91 or more, plus a Marketplace database |

## The stack we priced

- **Production:** an HTTP API, a worker that takes jobs from Postgres, and
  a Postgres database with about 1 GB of data.
- **Staging:** the same three, used a few hours a day.
- **Team:** four developers who all deploy.

Two measurements from our own tests on 20 December 2026 set the floor: an
idle Node API held 40.8 MB of memory and an idle Node worker 40.6 to 44.3
MB. For Railway we assumed each Node service averages 150 MB under load
and Postgres 250 MB, well above those idle figures.

## Why the totals differ

### Seats

Vercel Pro includes one deploying seat; each extra Owner, Member or
Developer is $20 a month. Render's Pro workspace and Railway Pro don't
charge per user. Gregale includes 10 seats on Hobby and 50 on Pro.

### Staging is a second set of instances

On Render, staging means three more services: $7, $7 and $6. On Vercel,
staging is a custom environment, and Daemons run there too, so the worker
costs twice. On Railway and Gregale, staging bills only what it uses.

### A database that never sleeps

On Render and Railway the database runs all month at a small, steady price. A
Gregale database stops when nobody queries it, and the plan includes a monthly
amount of compute. A running database uses at least 0.25 CU, so Pro's 75
CU-hours keep one awake for 300 hours a month, about 10 hours a day. That limit
is shared by production and staging.

A worker that asks Postgres for jobs every few seconds keeps the database awake
all day, about 180 CU-hours a month. That is more than twice what Pro includes,
and Pro stops the databases at twice its allowance even with overage turned on.
So this version of the stack needs Scale. To stay on Pro, start the worker from a
request or a cron instead of a polling loop: a cron every 15 minutes keeps the
database awake [about 13% of the time](/docs/postgres-why-awake).

### Workers that never sleep

A worker bills every hour it runs. Render's Starter worker is a flat $7.
A Vercel Daemon starts at 1 GiB, $15.48 a month of memory. Railway bills
the worker's actual memory, about $1.50 at 150 MB.

## What the seats alone cost

For five people who deploy, before any usage, at prices checked on December 31, 2026:

| Platform      | Five developers a month               | Who can join for free                          |
| ------------- | ------------------------------------- | ---------------------------------------------- |
| Vercel Pro    | $100: $20 with one seat, plus 4 × $20 | Viewers, who can't deploy                      |
| Netlify Pro   | $20                                   | Everybody                                      |
| Render Pro    | $25 plus compute                      | Everybody                                      |
| Railway Pro   | From $20, with $20 of usage included  | Everybody; a Hobby project can have 3 members  |
| Fly.io Team   | $250, with $150 of usage included     | Everybody; the Developer plan stops at 3 users |
| Gregale Hobby | $10 for the organization              | Up to 10 members, 50 on Pro                    |

On Gregale a team works in an organization, in beta. It needs a paid plan of its own, because
Free has no team seats:

```bash
gregale org create --name "Acme" acme
gregale --org acme billing plan hobby
gregale org members invite --org acme --email ada@example.com --role developer
```

The owner can also do this in the console: create the organization in Settings,
then choose its plan on the Plans page.

Each member has one role: owner, admin, developer, viewer or billing. A viewer can read apps and
logs and change nothing, and a developer can deploy but not delete an app. For CI and agents,
create a key with `gregale org key create --org acme` instead of sharing a person's.

## The line items

Checked 20 December 2026, against Railway's
[plans](https://docs.railway.com/reference/pricing/plans), Render's
[pricing](https://render.com/pricing), Vercel's
[pricing](https://vercel.com/pricing) and [Daemons
limits](https://vercel.com/docs/daemons/limits), and Gregale's [plans](/pricing).

| Item                 | Railway Pro                                     | Render, Pro workspace | Vercel Pro                              | Gregale Pro                       |
| -------------------- | ----------------------------------------------- | --------------------- | --------------------------------------- | --------------------------------- |
| Base                 | $20, includes $20 of usage                      | $25                   | $20 with 1 seat and $20 of usage credit | $30                               |
| 3 more developers    | $0                                              | $0                    | $60                                     | $0                                |
| API, production      | Memory $10 per GB-month, CPU $20 per vCPU-month | Starter $7            | Functions, by active CPU and memory     | GB-RAM-hours while awake          |
| Worker, production   | About $1.50                                     | Starter $7            | Daemon, 1 GiB, $15.48                   | 128 MB always on, 97 GB-RAM-hours |
| Postgres, production | Template service plus a volume at $0.15 per GB  | Basic-256mb $6        | Marketplace provider, billed separately | 3 databases on Pro, 75 CU-hours   |
| Staging copy         | Billed on use                                   | $20 more              | Another Daemon, $15.48                  | Inside the 1,000 GB-RAM-hours     |

Our Railway estimate: production and staging at 1.1 GB of memory on
average is $11, plus $5 of CPU at a quarter of a vCPU on average and
$0.30 for two 1 GB volumes: $16.30, inside the $20 the plan includes. Light traffic keeps Gregale well inside Pro's 1,000
GB-RAM-hours: two 128 MB workers use 194, and the API and staging run
only while they serve requests.

## When the ranking flips

- **Heavy steady traffic:** Railway's usage billing grows with memory and
  CPU; Render's fixed instances and Gregale's included hours grow in steps.
- **A database that is busy all day:** Render's $6 and Railway's usage price
  stay low. Gregale needs Scale for it.
- **One developer:** Vercel's seat cost disappears, and Hobby plans
  elsewhere cover a small stack.
- **Regions:** Gregale runs in one region, Beauharnois in Canada; Render,
  Railway and Vercel offer several.

## On Gregale

On Gregale (we run it), Pro is $30 a month for 25 apps with up to 1 GB
each, 1,000 GB-RAM-hours, 3 managed Postgres databases with 75 CU-hours, 5 PR
previews at once and 50 seats, none of them billed per person. HTTP apps scale to zero
when idle; a worker runs as a background service sized as small as you
set it.

Related: [what a queue worker costs when no jobs arrive](/articles/queue-worker-cost-when-idle) and
[how much Render bandwidth an API uses](/articles/render-bandwidth-pricing-api).

Sources: Railway, Render and Vercel pricing pages and documentation, and
Gregale's plans, checked 20 December 2026; the seat prices, and the pricing
pages of [Fly.io](https://fly.io/pricing/) and
[Netlify](https://www.netlify.com/pricing/), checked 31 December 2026; the
measurements and model described above.

To compare what each platform includes, see [one platform instead of many vendors](/features/one-platform).

To split the bill between teams, see [which team or project is driving it](/articles/which-team-or-project-drives-hosting-bill).
