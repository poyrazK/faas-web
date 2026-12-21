**Both RDS Proxy and PgBouncer stop a burst of short connections from
using up `max_connections`. They differ in what happens to session state.
In our test, a `SET` that went through PgBouncer in transaction mode leaked
to other clients and cancelled their queries. RDS Proxy is documented to
pin that client to one database connection instead. That keeps the state
correct but takes the connection out of sharing. RDS Proxy costs $0.015
per vCPU-hour of the database, with a 2 vCPU minimum ($21.90 a month).
PgBouncer is free software that you host and operate.**

```ini
; pgbouncer.ini, the settings we tested
[pgbouncer]
pool_mode = transaction
default_pool_size = 20
max_client_conn = 1000
```

## What we saw

PgBouncer 1.26.1 in front of PostgreSQL 16.15 with `max_connections = 100`,
on one machine, 20 December 2026. `pgbench -C` opened a new connection for
every transaction, the pattern of serverless functions and short scripts.
Each transaction inserted a row and slept 10 ms, for 10 seconds:

| Path      | Clients | Transactions in 10 s | Clients refused at connect | Peak server connections | Average latency |
| --------- | ------- | -------------------- | -------------------------- | ----------------------- | --------------- |
| Direct    | 50      | 9,414                | 0                          | 42                      | 53 ms           |
| Direct    | 200     | 6,637                | 103                        | 97                      | 303 ms          |
| PgBouncer | 200     | 14,729               | 0                          | 20                      | 136 ms          |

Direct, 103 of the 200 clients got `remaining connection slots are
reserved` and gave up. Through PgBouncer all 200 kept working on 20 server
connections. Each statement waited 28 ms on average for a free server
connection: 830 seconds of total wait across 29,459 server assignments.

Then we tested session state through the same pooler:

| Test                                                                   | Result                                                                                          |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Client A runs `SET statement_timeout = '50ms'` and disconnects         | The next 3 clients got the same server process, each showing `50ms`                             |
| Client B then runs a 100 ms query                                      | `canceling statement due to statement timeout`                                                  |
| Minutes later, a fresh 50-client pgbench run                           | One client aborted with the same statement timeout error                                        |
| A client takes `pg_advisory_lock(42)` and disconnects                  | The lock stayed held by an idle server connection until we ran `RECONNECT` on the admin console |
| Protocol-level prepared statements (`pgbench -M prepared`, 50 clients) | 9,102 transactions, 0 failures                                                                  |

## Why the two behave differently

### PgBouncer trusts the application

In transaction mode PgBouncer hands the server connection to the next
client when a transaction ends, and it doesn't run `server_reset_query`.
Its [feature table](https://www.pgbouncer.org/features.html) lists `SET`,
`LISTEN`, SQL `PREPARE` and `WITH HOLD` cursors as "Never" for transaction
pooling. Nothing stops a client from using them; the state stays on the
server connection for whoever gets it next. Prepared statements sent
through the driver protocol do work: `max_prepared_statements` defaults to
200 in current versions.

### RDS Proxy detects state and pins

AWS documents that RDS Proxy for PostgreSQL pins a client to its database
connection when it sees `SET` (except `SET LOCAL` inside an explicit
transaction), SQL `PREPARE` and `EXECUTE`, temporary tables, cursors,
`LISTEN`, `LOAD`, `nextval` and `setval` calls, session advisory locks, or
any statement over 16 KB. A pinned connection serves only that client until
it disconnects. With every client pinned, the proxy shares nothing, and
clients wait for a free connection for up to `ConnectionBorrowTimeout`,
120 seconds by default.

We didn't run RDS Proxy: those rows come from AWS's documentation, not from
our test.

## Cost and limits compared

Checked 20 December 2026, against the [RDS Proxy pricing
page](https://aws.amazon.com/rds/proxy/pricing/) (US East, N. Virginia),
[avoiding pinning](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy-pinning.html),
[RDS Proxy quotas and limitations](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html)
and the [PgBouncer configuration](https://www.pgbouncer.org/config.html).
Monthly figures assume 730 hours:

| Database behind the pooler    | RDS Proxy per month            | PgBouncer              |
| ----------------------------- | ------------------------------ | ---------------------- |
| db.r6g.large, 2 vCPU          | $21.90                         | The host you run it on |
| db.r6g.xlarge, 4 vCPU         | $43.80                         | The host you run it on |
| db.r6g.4xlarge, 16 vCPU       | $175.20                        | The host you run it on |
| Aurora Serverless v2, any ACU | $87.60 or more (8 ACU minimum) | The host you run it on |

| Question                         | RDS Proxy                                          | PgBouncer                           |
| -------------------------------- | -------------------------------------------------- | ----------------------------------- |
| Where can clients connect from?  | The same VPC only; it can't be publicly accessible | Anywhere you expose it              |
| Read replicas of an RDS instance | No; a proxy targets the writer instance            | Yes, as another `[databases]` entry |
| Session state                    | Pinned: correct, but no sharing                    | Leaks unless the app avoids it      |
| High availability                | Managed across two Availability Zones              | Yours to build                      |
| Who patches it                   | AWS                                                | You                                 |

RDS Proxy wins when the database is already RDS or Aurora, the callers are
Lambda functions in the same VPC, and you'd rather pay per vCPU than run a
pooler. PgBouncer wins for Postgres outside AWS, for replicas, or for apps
that keep session state out of their queries. On Aurora Serverless v2 that
sits near its minimum, the 8 ACU floor can cost more than the database.

## On Gregale

Gregale's [managed PostgreSQL](/docs/postgres-connection-pooling) (we run
it) puts `read_write` URLs behind a transaction-mode pooler, so the same
rules apply: use `SET LOCAL` inside a transaction, transaction-level
advisory locks, and your driver's prepared statements. The docs list each
replacement. Code that needs `LISTEN` binds a separate `session` credential,
limited to 42 connections across every instance of the app. Keep each
instance's client pool small, about the instance's concurrency.

Related: [too many connections from FastAPI](/articles/fix-fastapi-postgres-too-many-connections),
[SQLAlchemy QueuePool limit reached](/articles/sqlalchemy-queuepool-limit-reached),
[Prisma P2024 pool timeout](/articles/prisma-p2024-connection-pool-timeout)
and [Prisma P1017](/articles/prisma-p1017-server-has-closed-the-connection).

Sources: the AWS and PgBouncer pages linked above and the [RDS instance
class table](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.DBInstanceClass.Summary.html),
checked 20 December 2026. Results reproduced locally with PgBouncer 1.26.1,
PostgreSQL 16.15 and pgbench.
