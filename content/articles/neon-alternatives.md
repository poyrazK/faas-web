**The right Neon alternative depends on which part of Neon you'd miss
most: scale to zero, branches, or the free plan.**
Xata and Gregale keep both scale to zero and branches. Aurora Serverless v2
scales to zero but takes about 15 seconds to resume. Supabase keeps
branches but runs a paid database all the time. Prisma Postgres bills per
query instead of per hour. PlanetScale Postgres starts at $5 a month for a
database that's always on. No one beats Neon's free plan for a database
that sleeps most of the day. Checked December 9, 2026, and the prices of all
but Aurora again on January 1, 2027.

## Compared

|                          | Scales to zero                                                        | Wake time                                   | Branches                                                     | Free plan                                              | Lowest paid price                                                                                                       |
| ------------------------ | --------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| **Neon**                 | After 5 min; on Launch it can be turned off, on Scale 1 min to 1 week | "A few hundred milliseconds" (Neon)         | 10 per project (25 on Scale); extra $1.50 a branch-month     | 100 CU-hours and 1 GB per project, 100 projects        | Launch: $0.106 per CU-hour, $0.35 per GB-month, no minimum                                                              |
| **Gregale**              | After 2 min by default, 1 min to 1 hour                               | 1.1 to 1.75 s to connect cold in our test   | Branches with a TTL; 2 short-lived on Hobby, 5 Pro, 20 Scale | None                                                   | Hobby: $10 a month with 1 database, 1 GiB, 25 CU-hours, and 5 apps; Pro: $30 with 3 databases, 75 CU-hours, and 25 apps |
| **Xata**                 | Yes                                                                   | "~1s" on Xata Cloud                         | Included, no per-branch fee                                  | Free trial                                             | No public price any more: ask its sales team                                                                            |
| **Aurora Serverless v2** | Auto-pause at 0 ACUs after 5 min to 1 day                             | About 15 s; 30 s or more after a day paused | No (clones and snapshots instead)                            | AWS free plan: up to 4 ACUs and 1 GiB per cluster      | Per ACU-hour plus storage                                                                                               |
| **Supabase**             | No; Free projects pause after a week of inactivity                    | –                                           | $0.01344 per branch-hour on Pro and Team                     | 2 active projects                                      | Pro from $25 a month                                                                                                    |
| **Prisma Postgres**      | Not stated; billed per operation, not per hour                        | –                                           | Not stated                                                   | 200,000 operations and 2 GB; queries stop at the limit | Starter: $10 a month for 1M operations and 10 GB                                                                        |
| **PlanetScale Postgres** | No                                                                    | –                                           | –                                                            | None listed                                            | PS-5: $5 a month single node (512 MiB); $15 with high availability                                                      |

**Xata is changing owners.** [ClickHouse announced on November 9, 2026](https://clickhouse.com/blog/managed-postgres-ga-xata-acquisition)
that it is buying Xata. New sign-ups are [still open](https://xata.io/blog/xata-is-joining-clickhouse), and Xata says it
will move its customers to ClickHouse's own managed Postgres once that has the same features. It gives no date,
and its pricing page lists no prices now. Ask about both before you put production there.

## What a busy-by-day app costs on Neon

Before you move, find out what drives your bill. We built an hourly trace of one app: 0.5 CU on
weekdays from 08:00 to 18:00 with two hours at 2 CU, a nightly job, 10 GB of data and 40 preview
branches a month that live for 3 days. On Neon's Launch plan, at the prices of December 20, 2026:

| Line item                         | Normal month | Scale to zero off | Previews never deleted |
| --------------------------------- | -----------: | ----------------: | ---------------------: |
| Production compute                |       $20.15 |            $32.82 |                 $20.15 |
| Storage and 7 days of history     |        $4.20 |             $4.20 |                  $4.20 |
| Preview branch compute            |        $3.18 |             $3.18 |                  $3.18 |
| Branch-hours over the 10 included |           $0 |                $0 |                 $17.51 |
| **Total**                         |   **$27.53** |        **$40.20** |             **$45.04** |

- **Scale to zero sets the floor.** With it off, the compute never goes below 0.25 CU. That is $19.35
  a month before any traffic.
- **Branches cost nothing until you keep them.** Neon bills $0.002 an hour for each one past the 10
  included. An expiry date on every branch fixes that.
- **History follows writes,** not the size of the database.
- **The Scale plan doubles it.** The same trace comes to $55.36 there, because compute is $0.222 per
  CU-hour instead of $0.106.

The same kind of app on AWS: [what Aurora Serverless v2 costs between
bursts](/articles/aurora-serverless-v2-cost-between-bursts).

If the bill is high because of the second or third column, a setting solves it, and you don't need to
move. The trace is a model. Export a week of your own usage and put it in its place.

## What a team of five pays for the database and the app

People are free on most of these. Neon and Supabase list unlimited members, and Prisma has no charge per
person. What decides the bill is how many hours the database is in use, and where the app runs. Here is an
API and a worker with 512 MB each, next to the smallest database, before storage:

| Setup                                | Database in use 10 hours a day | Day and night |
| ------------------------------------ | -----------------------------: | ------------: |
| **Railway Pro**, app and database    |                       From $20 |      From $20 |
| **Gregale**, app and database        |                     $30 on Pro |  $99 on Scale |
| **Neon Launch**, app on Gregale Pro  |                         $38.06 |        $49.35 |
| **Render Pro workspace**, both       |                            $45 |           $45 |
| **Supabase Pro**, app on Gregale Pro |                            $55 |           $55 |

So if your database never rests, don't move it to Gregale to save money. Keep it on Neon and run only the
app on Pro: together they cost half of Scale. An app on Pro or Scale can reach a database elsewhere after
`gregale app egress-ports add 5432`. Put both close to each other, because every query makes the trip. Gregale
runs near Montreal.

## Pick by what you'd miss

- **Scale to zero, outside a hosting platform:** Xata, which also keeps
  branches and has no per-branch fee, if its new owner's plans suit you. Aurora
  Serverless v2 pauses too, but a 15-second resume rules it out for a
  user-facing first request.
- **A database that's always on, for the least money:** PlanetScale
  Postgres at $5 a month for a single small node. Our
  [managed Postgres pricing comparison](/articles/managed-postgres-pricing-compared)
  also covers Fly.io ($4), Heroku ($5) and Render ($6.30).
- **Branches per pull request with a full backend around them:** Supabase
  Pro, at about $9.81 per branch for a month that it's kept.
- **Pay per query:** Prisma Postgres, if your traffic is small and
  predictable. The free plan stops answering at 200,000 operations a month.
- **The app and its database on one plan, both stopping when idle:**
  Gregale.

## The Gregale option

On Gregale, managed Postgres comes with the app hosting. The database's
compute suspends after 2 minutes idle by default, and it can start while
the app wakes, so the two cold starts overlap:

```sh
gregale postgres create orders
gregale postgres attach orders my-api --env DATABASE_URL
gregale postgres suspend-timeout set orders 5m
gregale postgres app-wake set orders on
```

Branches restore from the latest point, or any point in the last 7 days,
and purge themselves:

```sh
gregale postgres branch orders pr-42 --ttl 2h
```

Point-in-time restore covers 7 days on every plan that includes Postgres. The first query after
idle waits for the database to start: 1.1 to 1.75 seconds in our
measurement, 0.92 seconds with `app-wake` on; see
[slow first query after Postgres scales to zero](/articles/postgres-slow-first-query-after-idle).

What you give up compared with Neon:

- **No free plan.** Managed Postgres starts at Hobby, $10 a month.
- **Few hours on the lower plans.** Every plan suspends idle databases. Hobby's
  25 CU-hours keep the smallest one awake about 3 hours a day, Pro's 75 about
  10 hours, and Scale's 200 the whole month.
- **One zone, no high-availability promise.** Recovery is point-in-time
  restore and a 7-day undo for deletes.
- **Usage is capped by default.** Compute and storage past the plan are
  billed only if you turn on overage.

For a database alone, stay on Neon. Gregale makes sense when the plan also
replaces your app hosting, and the database rests for part of the day.

## Sources

Gregale facts come from the [Postgres docs](/docs/postgres) and our
[cold-start measurement](/articles/postgres-slow-first-query-after-idle).
Other providers, checked December 9, 2026, and all prices but Aurora's again on January 1, 2027:
[Neon pricing](https://neon.com/pricing),
[Xata pricing](https://xata.io/pricing),
[Aurora Serverless v2 auto-pause](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2-auto-pause.html),
[Aurora pricing](https://aws.amazon.com/rds/aurora/pricing/),
[Supabase pricing](https://supabase.com/pricing),
[Supabase branching](https://supabase.com/docs/guides/deployment/branching),
[Prisma Postgres pricing](https://www.prisma.io/pricing),
[PlanetScale pricing](https://planetscale.com/pricing).

Related: [Supabase vs Neon for pull request previews](/articles/supabase-vs-neon-pull-request-previews) and
[Supabase alternatives by service](/articles/supabase-alternatives).
