**For a team of four running an API, a worker and Postgres in production
and staging, our model comes to about $20 a month on Railway Pro, $30 on
Gregale Pro, $65 on Render's Pro workspace, and about $91 on Vercel Pro
before the database. What separates them is less the compute than how
each platform charges for people and for the staging copy.**

| Team of 4, production and staging, a month | Platform fee and seats | Compute and databases                               | Total                                    |
| ------------------------------------------ | ---------------------- | --------------------------------------------------- | ---------------------------------------- |
| Railway Pro                                | $20, unlimited seats   | About $16, inside the $20 included                  | About $20                                |
| Gregale Pro                                | $30, 50 seats included | Inside the plan                                     | $30                                      |
| Render, Pro workspace                      | $25, unlimited users   | $40                                                 | $65                                      |
| Vercel Pro                                 | $80 for 4 seats        | Daemons $30.96, over the $20 credit, plus functions | $91 or more, plus a Marketplace database |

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

### Workers that never sleep

A worker bills every hour it runs. Render's Starter worker is a flat $7.
A Vercel Daemon starts at 1 GiB, $15.48 a month of memory. Railway bills
the worker's actual memory, about $1.50 at 150 MB.

## What the seats alone cost

For five people who deploy, before any usage, at prices checked on December 9, 2026:

| Platform      | Five developers a month                         | Who can join for free       |
| ------------- | ----------------------------------------------- | --------------------------- |
| Vercel Pro    | $100: $20 with one seat, plus 4 × $20           | Viewers, who can't deploy   |
| Netlify Pro   | $20                                             | Everybody                   |
| Render Pro    | $25 plus compute                                | Everybody                   |
| Railway Pro   | No seat fee; Hobby allows 3 members per project | Everybody                   |
| Fly.io        | $0 plus usage; the Free plan has one user       | Everybody on Pay As You Go  |
| Gregale Hobby | $10 for the organization                        | Up to 10 members, 50 on Pro |

On Gregale a team works in an organization, in beta. It needs a paid plan of its own, because
Free has no team seats:

```bash
gregale org create --name "Acme" acme
gregale --org acme billing plan hobby
gregale org members invite --org acme --email ada@example.com --role developer
```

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
| Worker, production   | About $1.50                                     | Starter $7            | Daemon, 1 GiB, $15.48                   | 128 MB always on, 91 GB-RAM-hours |
| Postgres, production | Template service plus a volume at $0.15 per GB  | Basic-256mb $6        | Marketplace provider, billed separately | Included, 3 databases on Pro      |
| Staging copy         | Billed on use                                   | $20 more              | Another Daemon, $15.48                  | Inside the 1,000 GB-RAM-hours     |

Our Railway estimate: production and staging at 1.1 GB of memory on
average is $11, plus $5 of CPU at a quarter of a vCPU on average and
$0.30 for two 1 GB volumes: $16.30, inside the $20 the plan includes. Light traffic keeps Gregale well inside Pro's 1,000
GB-RAM-hours: two 128 MB workers use 182.5, and the API and staging run
only while they serve requests.

## When the ranking flips

- **Heavy steady traffic:** Railway's usage billing grows with memory and
  CPU; Render's fixed instances and Gregale's included hours grow in steps.
- **One developer:** Vercel's seat cost disappears, and Hobby plans
  elsewhere cover a small stack.
- **Regions:** Gregale runs in one region, Beauharnois in Canada; Render,
  Railway and Vercel offer several.

## On Gregale

On Gregale (we run it), Pro is $30 a month for 25 apps with up to 1 GB
each, 1,000 GB-RAM-hours, 3 managed Postgres databases, 5 PR previews at
once and 50 seats, none of them billed per person. HTTP apps scale to zero
when idle; a worker runs as a background service sized as small as you
set it.

Related: [what a queue worker costs when no jobs arrive](/articles/queue-worker-cost-when-idle) and
[how much Render bandwidth an API uses](/articles/render-bandwidth-pricing-api).

Sources: Railway, Render and Vercel pricing pages and documentation, and
Gregale's plans, checked 20 December 2026; the measurements and model
described above.

To compare what each platform includes, see [one platform instead of many vendors](/features/one-platform).

To split the bill between teams, see [which team or project is driving it](/articles/which-team-or-project-drives-hosting-bill).
