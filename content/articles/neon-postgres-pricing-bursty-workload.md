**On Neon's Launch plan, a bursty production app is billed mostly for the
hours its compute is awake, so turning off scale to zero and leaving preview
branches behind change the bill more than traffic does. In our dated model
of an app busy on weekday office hours, with 40 short-lived preview branches
a month, the month came to $27.53. With scale to zero off it was $40.20,
and with every preview branch left in place it was $45.04. Restore history
added under $1.50 a month in every case.**

| Line item, Launch plan            | Base month | Scale to zero off | Previews never deleted |
| --------------------------------- | ---------- | ----------------- | ---------------------- |
| Production compute                | $20.15     | $32.82            | $20.15                 |
| Storage, 10 GB                    | $3.50      | $3.50             | $3.50                  |
| Restore history, 7-day window     | $0.70      | $0.70             | $0.70                  |
| Preview branch compute            | $3.18      | $3.18             | $3.18                  |
| Branch-hours over the 10 included | $0         | $0                | $17.51                 |
| Egress, under 500 GB              | $0         | $0                | $0                     |
| **Total**                         | **$27.53** | **$40.20**        | **$45.04**             |

## The workload

We held the application steady and built an hourly compute trace for one
week, then scaled it to a 730-hour month:

- **Weekdays:** 0.5 CU from 08:00 to 18:00, with two peak hours at 2 CU,
  plus a nightly job of 30 minutes at 1 CU.
- **Weekends:** only the nightly job.
- **Idle:** compute scales to zero after 5 minutes, which we billed at the
  0.25 CU minimum after each busy period.
- **Data:** 10 GB stored, 0.5 GB of changes a day.
- **Previews:** 40 pull requests a month, each with a branch that lives 3
  days and is active 1 hour a day at 0.25 CU. About 4 exist at once.

That trace used 190.1 CU-hours a month with scale to zero, and 309.6 with
it off. The preview branches added 30 CU-hours.

Rates checked on [Neon's pricing page](https://neon.com/pricing) on 20
December 2026, Launch plan: compute $0.106 per CU-hour, storage $0.35 per
GB-month, instant restore history $0.20 per GB-month of changes kept, 10
branches per project included and $0.002 per extra branch-hour, 500 GB of
egress per project included. Neon lists no monthly minimum. We left out
snapshots, Auth, Object Storage, Functions and taxes.

## Why these line items move

### Scale to zero sets the floor

With scale to zero, a quiet hour costs nothing. With it off, the compute
stays at least at 0.25 CU, which is 182.5 CU-hours a month, $19.35 before any
traffic. Our trace was idle about two thirds of the week, so that floor
added $12.67.

### Preview branches are free until you keep them

Up to 10 branches per project are included, and Neon bills $0.002 an hour
for each one beyond that. Our 4 concurrent previews never reached the limit.
Left in place, 40 new branches a month climb past 10 within a week, and the
extra branch-hours came to 8,754, or $17.51. Branch expiration, which Neon
supports, deletes them on a schedule.

### Restore history follows writes, not size

Neon bills restore history on the change records kept in the history
window, which defaults to 1 day and goes up to 7 days on Launch and 30 on
Scale. At 0.5 GB of changes a day, 7 days cost $0.70. Doubling the write
volume doubled it to $1.40; the 10 GB database size didn't enter into it.

## Sensitivity: the Scale plan

The same trace on Scale, for its 30-day history window and compliance
features, priced compute at $0.222 per CU-hour: $42.20 for production and
$6.66 for previews, with 30 days of history at $3.00. The month came to
$55.36, about twice Launch, almost all of it from the compute rate.

## Verify it

Export a week of your own compute usage from Neon's console or API and put
it in place of our trace. Check three numbers first: hours with compute
awake, the number of branches alive at once, and your daily change volume.

## On Gregale

On Gregale (we run it), [managed
Postgres](/articles/managed-postgres-pricing-compared) is part of the app
plans: Hobby at $10 a month includes 25 CU-hours, Pro at $30 includes 75 and
Scale at $99 includes 200, with a 7-day restore window and restore history
included up to each plan's storage. A database suspends after 2 minutes idle
by default, and branches with a time to live of 7 days or less don't count
toward the database limit. Gregale's compute sizes are its own, so compare
by running your workload rather than by matching CU counts. It fits apps
whose database and code can share one plan; it doesn't offer read replicas
or a high-availability promise, and a workload past Scale's 200 CU-hours
pays $0.2331 per extra CU-hour with overage turned on.

Related: [Aurora Serverless v2 between bursts](/articles/aurora-serverless-v2-cost-between-bursts),
[test a migration on a branch with a TTL](/articles/test-migration-postgres-branch-ttl) and
[Prisma Accelerate after its retirement](/articles/prisma-accelerate-pricing-retirement).

Sources: Neon's [pricing page](https://neon.com/pricing) and [history
window documentation](https://neon.com/docs/postgres/backup-restore/history-window),
checked 20 December 2026; the model and trace described above.
