**A weekday schedule cuts a staging fleet's compute bill by about 63%.
Sleeping on demand cuts it by about 90%, but only if nothing keeps the
environments awake. In our model, ten staging environments cost $1,105 a
month always on, $410 stopped outside 08:00–20:00 on weekdays, and $104
billed only while someone used them. The schedule wins on predictability:
nobody waits during working hours. Demand-based sleep wins when use is
sparse and irregular, and it costs every first request after a pause a wake.**

## The model

These are calculations, not measurements. Prices are AWS on-demand, US
East (N. Virginia), checked 20 December 2026 in AWS's published price
lists. One staging environment is:

| Part                                            | Rate                 |
| ----------------------------------------------- | -------------------- |
| 2 × EC2 t3.medium (app)                         | $0.0416 an hour each |
| 1 × RDS for PostgreSQL db.t4g.medium, Single-AZ | $0.065 an hour       |
| 20 GB of RDS gp3 storage                        | $0.115 per GB-month  |

That's $0.1482 an hour of compute plus $2.30 a month of storage, which
RDS bills even while the instance is stopped. A month has 730 hours and
about 21.74 weekdays.

| Strategy                                                            | Billed compute hours | Per environment | 10 environments |
| ------------------------------------------------------------------- | -------------------- | --------------- | --------------- |
| Always on                                                           | 730                  | $110.49         | $1,104.86       |
| Schedule: weekdays 08:00–20:00                                      | 260.9                | $40.96          | $409.64         |
| Sleep on demand: 6 sessions a weekday of 20 min, 5 min idle timeout | 54.4                 | $10.36          | $103.55         |

The demand row prices sleep at the same hourly rates to isolate the effect
of billed hours. EC2 and RDS don't sleep on demand by themselves, so on a
platform that does, use its own rates.

## What changes the answer

### A missed start costs time on a schedule

Someone needs staging at 21:00 or on Saturday. They start it by hand and
wait for the instances and the database to come up; we didn't time that,
so time your own. If it's left running until the next scheduled stop, two
such starts a week, 10 hours each, add $12.84 a month per environment,
about a third more.

### Anything that polls keeps a sleeping environment awake

Demand-based sleep only saves money while nothing sends traffic. An uptime
check every minute, a test suite every 4 minutes against a 5-minute idle
timeout, or a webhook retry loop keeps the environment awake all month:
730 billed hours, more than the schedule. Point monitors at production, or
run them on a schedule too.

### Sensitivity: more use, longer timeouts

| Change to the demand row               | Billed hours | Per environment |
| -------------------------------------- | ------------ | --------------- |
| As modelled: 6 sessions, 5 min timeout | 54.4         | $10.36          |
| 12 sessions a weekday                  | 108.7        | $18.41          |
| 15 min idle timeout                    | 76.1         | $13.58          |

Demand-based sleep stays ahead until an environment is awake about 12
hours every weekday, the length of the schedule's window.

### RDS restarts a stopped instance after 7 days

AWS [starts a stopped RDS instance](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_StopInstance.html)
again after 7 days. A nightly schedule never hits that. A "stop it for the
holidays" plan does, unless the scheduler stops it again.

## Run it for your fleet

Count billed hours first, then multiply by your rates. Storage and
anything that can't stop, such as a NAT gateway or a load balancer, go on
top of every row unchanged:

```python
weekdays = 365.25 / 12 * 5 / 7            # 21.74 a month
rate = 2 * 0.0416 + 0.065                 # your $ per environment-hour
always = 730 * rate
schedule = weekdays * 12 * rate           # 08:00-20:00
sessions, minutes, idle_timeout = 6, 20, 5
on_demand = weekdays * sessions * (minutes + idle_timeout) / 60 * rate
```

Get the session count from your access logs, not from memory: count the
gaps longer than your idle timeout between requests to each environment.

## How to choose

| Your staging use                                   | Pick                                 |
| -------------------------------------------------- | ------------------------------------ |
| A team that uses staging all day, every weekday    | Schedule                             |
| Many environments, each used a few times a day     | Sleep on demand                      |
| Preview environments per pull request              | Sleep on demand, with a TTL          |
| Long-running jobs or queues that must keep working | Always on, or a schedule wide enough |

## On Gregale

On Gregale (we run it), apps [park after an idle
timeout](/docs/plans) of 1 minute on Hobby and 5 minutes on Pro, and bill
GB-RAM-hours only while running. The demand row above, with one 512 MB
instance per environment, is about 272 GB-RAM-hours for all ten, inside the
1,000 included in Pro. Past the allowance it is $0.05 per GB-RAM-hour.
Managed PostgreSQL [suspends after 2 minutes idle](/docs/postgres-scale-to-zero)
by default, and every wake bills at least one suspend timeout. A request to
a parked app waits for the wake; browsers see a [waking
page](/docs/scale-to-zero-wake-page) if it takes longer than 1.5 seconds.

Related: [scale-to-zero pricing compared](/articles/which-hosting-platforms-scale-to-zero#three-monthly-bills-worked-out),
[Postgres branch per PR with a TTL](/articles/test-migration-postgres-branch-ttl)
and [canary vs blue-green vs rolling deploys](/articles/canary-deploys#canary-blue-green-or-rolling).

Sources: AWS's EC2 and RDS on-demand price lists for US East and the RDS
stop-instance guide linked above, checked 20 December 2026. Gregale rates
from its [plans](/docs/plans) and [PostgreSQL usage
limits](/docs/postgres-usage-limits).

To make a staging copy from production with one command, see [environments on Gregale](/features/environments).
