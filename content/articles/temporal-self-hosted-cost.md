**Self-hosting Temporal costs about $107 a month in AWS list prices for one
server and a small Postgres, or $452 for two of everything in two zones. The
larger cost is people: at eight hours a month and $90 an hour, the two-zone
setup comes to about $1,170. Temporal Cloud charges $50 per million actions, so
100,000 five-action orders cost about $28 there. Below several million actions a
month, self-host for control over your data, not to save money.**

| Per month, us-east-1              | One server | Two zones  |
| --------------------------------- | ---------- | ---------- |
| Temporal server (Fargate)         | $72        | $144       |
| Web UI (Fargate)                  | $9         | $18        |
| Postgres (RDS)                    | $23        | $246       |
| Database disk                     | $2         | $23        |
| Load balancer                     | none       | $21        |
| **Infrastructure**                | **$107**   | **$452**   |
| Work: 2 hours, or 8 hours, at $90 | $180       | $720       |
| **Total**                         | **$287**   | **$1,172** |

## What's in the numbers

AWS list prices from 22 December 2026, 730 hours, no discounts:

- **One server:** one container with 2 vCPU and 4 GB, a `db.t4g.small` in one
  zone with 20 GB.
- **Two zones:** two containers for each of Temporal's four services at half a
  vCPU and 1 GB, a `db.m7g.large` in two zones with 100 GB, one network load
  balancer.

The hours and the $90 are our assumptions. Put in your own. Not included: your
Workers, which you run with either option, plus staging, monitoring, logs and
traffic between zones.

Temporal's own guide describes the one-server setup for small teams. It is
clear about the limit: while that server is down, timers don't fire and Workers
get no tasks. Nothing is lost, because the state is in Postgres.

## What we rehearsed

On 22 December 2026 we ran Temporal Server 1.33.0 with 512 shards on Postgres
16 on a laptop. We measured storage with about 1,670 closed orders. For the
restore, we closed 100 orders and took a backup while one more was waiting. Then
we let the system continue, deleted the databases and restored.

### Storage is small

A closed order with three steps and one signal used about **24 KB** in Postgres,
indexes included. More than half was the table for searching workflows, not the
history. A million orders a month with seven days of retention is about 6 GB,
and with 90 days about 72 GB, or $17 a month on the two-zone disk.

### A restore goes back in time

The restore and restart took 22 seconds for this tiny database. The result is
what matters:

- An order that had **finished after the backup** came back as running. It was
  waiting for a signal it had already received. When we sent the signal again,
  the payment was captured a second time.
- An order that had **started after the backup** was gone. Its payment had
  gone through, and Temporal had no record of it.

Any database behaves like this. With a workflow engine it hurts more, because
the engine will act on what it finds. So use point-in-time recovery, which
loses minutes instead of a day, and give each payment call the order ID as its
idempotency key. Then a repeated step is refused by the payment provider.

## Where the hours go

- **Upgrades.** You upgrade one minor version at a time: schema first, then the
  server. Skipping versions isn't supported. Some steps need planning, such as
  the Postgres table rebuild on the way through 1.30 and 1.31.
- **The shard count.** You choose it before the first start and can't change it.
  The Docker image defaults to 4, which is for development. Set 512.
- **Access.** There are no user roles or audit log out of the box. You connect
  your own login, and keep port 7233 on a private network.
- **Watching it.** Database latency, database disk, and the shard count after
  each restart.
- **Restores.** Try one each quarter.

Two hours a month is realistic for one server that may be down during an
upgrade. A setup that must stay up needs more.

## How it compares with Temporal Cloud

A workflow start, each step, each retry and each signal are actions. Our order
uses five.

| Orders a month | Actions   | Temporal Cloud | Two zones, self-hosted, with 8 hours |
| -------------- | --------- | -------------- | ------------------------------------ |
| 10,000         | 50,000    | $3             | $1,172                               |
| 100,000        | 500,000   | $28            | $1,172                               |
| 1,000,000      | 5,000,000 | $275           | $1,172                               |

That is $50 per million plus the Developer plan's 10% support charge, before
the monthly credits of $5 each and without storage. The Business plan costs at
least $500 a month and includes 2.5 million actions.

**What changes the answer:** the hours. At four hours a month, two zones cost
$812. At sixteen, $1,892. If you already have a team that runs Postgres and
containers for other services, count only the added time. Then self-hosting can
win from about 8 million actions a month.

## Which to pick

| Your situation                                   | Pick                             |
| ------------------------------------------------ | -------------------------------- |
| Trying Temporal, or fewer than a million actions | Temporal Cloud                   |
| Workflow data must stay in your own network      | Self-host, two zones             |
| Internal jobs that can wait during an upgrade    | Self-host, one server            |
| Tens of millions of actions and a platform team  | Get both quotes                  |
| A few flows with retries and waits               | A lighter engine, or a job table |

## Verify it

Restore last night's backup into a separate database and start a server on it
with **no Workers connected**. Check how many workflows are running compared
with production. Then connect a Worker whose payment and email calls are fakes,
and count what it tries to repeat.

## On Gregale

We don't suggest running a Temporal server or its Workers on Gregale (we run
it): both need to stay on, and Gregale apps sleep between requests. Gregale has
code-first workflows of its own, in preview on Hobby and above, with no fee per
step. They can wait up to 30 days on Hobby and 365 on Scale without billing the
app for the wait. If you need Temporal's language support, its replay tools or
its workflow search, use Temporal.

Related: [Temporal alternatives](/articles/temporal-alternatives), [Restate vs
Temporal](/articles/restate-vs-temporal-order-workflow) and [BullMQ vs
Temporal](/articles/bullmq-vs-temporal).

Sources: our measurements; Temporal on [small self-hosted
services](https://docs.temporal.io/self-hosted-guide/small-deployment),
[upgrades](https://docs.temporal.io/self-hosted-guide/upgrade-server),
[actions](https://docs.temporal.io/evaluate/cloud/actions) and [Cloud
pricing](https://docs.temporal.io/cloud/pricing); AWS prices for
[Fargate](https://aws.amazon.com/fargate/pricing/), [RDS for
PostgreSQL](https://aws.amazon.com/rds/postgresql/pricing/) and [load
balancers](https://aws.amazon.com/elasticloadbalancing/pricing/).
