**Between bursts, Aurora Serverless v2 bills its minimum capacity, so for an
intermittent API the quiet hours decide the bill. In our dated model of an
API busy only in weekday office hours, a 0.5 ACU minimum cost $70.98 a month
in compute; letting it scale to 0 ACU and pause after 5 idle minutes cut
that to $41.51. Anything that touches the database more often than the pause
interval, such as a health check every 4 minutes, keeps it awake and puts
the bill back at $70.98. Each resume took about 15 seconds by AWS's
documentation.**

| Setup, us-east-1, Aurora Standard         | ACU-hours a month | Resumes a month | Compute | Month with 50 GB and 30M I/Os |
| ----------------------------------------- | ----------------- | --------------- | ------- | ----------------------------- |
| Minimum 0.5 ACU, no pause                 | 591.5             | 0               | $70.98  | $81.98                        |
| Minimum 0 ACU, pause after 5 minutes      | 345.9             | 552             | $41.51  | $52.51                        |
| Same, plus a health check every 4 minutes | 591.5             | 0               | $70.98  | $81.98                        |
| Same, but the job runs every 15 minutes   | 471.0             | 2,220           | $56.52  | $67.52                        |

```sh
aws rds modify-db-cluster --db-cluster-identifier api-db \
  --serverless-v2-scaling-configuration MinCapacity=0,MaxCapacity=8,SecondsUntilAutoPause=300
```

## The workload

We built a week of minute-level load and scaled it to a 730-hour month:

- **Weekdays 09:00 to 17:00:** 1 ACU, with six 20-minute bursts a day at 4
  ACU.
- **All other hours:** idle, except a job that needs the database for 2
  minutes every hour.
- **Awake but idle:** billed at 0.5 ACU, the smallest running size, until
  the pause interval passes.
- **Storage and I/O:** 50 GB and 30 million I/O requests a month.

Rates for Aurora PostgreSQL in US East (N. Virginia), checked 20 December
2026 from the [Aurora pricing page](https://aws.amazon.com/rds/aurora/pricing/):
$0.12 per ACU-hour on Aurora Standard and $0.16 on I/O-Optimized; storage
$0.10 per GB-month on Standard and $0.225 on I/O-Optimized; I/O $0.20 per
million requests on Standard and included on I/O-Optimized. We left out
backups beyond the free allowance, snapshots, data transfer and RDS Proxy.

## Why the quiet hours decide the bill

### The minimum runs all month

Office hours with bursts used about 304 ACU-hours a month. With a 0.5 ACU
minimum, the 128 hours a week outside them still ran at 0.5 ACU or more, and
the minimum alone is
365 ACU-hours a month, $43.80, before any request. Scaling to 0 ACU removes
that floor: a paused instance bills no ACUs, only storage.

### Pausing needs real silence

AWS [pauses an instance](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2-auto-pause.html)
only when no user-initiated connections arrive for the interval you set,
from 5 minutes to 1 day. Aurora's own health checks don't count, but your
monitor's database query does. A check every 4 minutes never lets a 5-minute
timer run out. A cluster with logical replication enabled doesn't pause its
writer either.

### Each resume costs time, not just ACUs

AWS gives about 15 seconds as a typical resume, and 30 seconds or more after
a pause longer than a day, and recommends client timeouts above that. With
the job every 15 minutes, the database resumed 2,220 times a month: each run
waited for a resume, and each wake billed 5 more minutes at 0.5 ACU.

## Sensitivity: I/O-Optimized

I/O-Optimized drops the I/O charge but raises the ACU and storage rates. In
the pausing setup it came to $66.59 a month against $52.51 on Standard: our
I/O was $6 of the bill, about 11%. AWS positions I/O-Optimized for clusters
where I/O exceeds 25% of the Aurora spend.

## Verify it

Read a week of `ServerlessDatabaseCapacity` from CloudWatch for your
cluster, minute by minute, and multiply the hours by your ACU rate. Then
check whether the instance ever paused: a paused instance reports 0 ACUs, and
RDS records events when it pauses and resumes.

## On Gregale

On Gregale (we run it), a [managed Postgres
database](/articles/managed-postgres-pricing-compared) suspends after 2
minutes idle by default, configurable from 1 minute to 1 hour, and every wake
bills at least that long. Compute hours are included in the app plan: 25 on
Hobby at $10, 75 on Pro at $30 and 200 on Scale at $99, with 7 days of
restore history. `gregale postgres app-wake set` starts the database when
your app wakes, so the first request doesn't wait for both. Gregale runs a
database in one zone with no standby; if you need Aurora's replicas and
failover, the quiet-hours settings above are the lever on AWS.

Related: [Neon pricing for a bursty app](/articles/neon-alternatives#what-a-busy-by-day-app-costs-on-neon),
[Postgres failover and retries](/articles/postgres-failover-retries-lost-writes) and
[find which endpoint drives your bill](/articles/find-which-app-endpoint-drives-cloud-bill).

Sources: AWS's Aurora pricing and auto-pause documentation linked above,
checked 20 December 2026; the model and trace described above.
