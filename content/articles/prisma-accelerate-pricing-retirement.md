**Prisma Accelerate for databases outside Prisma Postgres was retired on 8
December 2026, and its requests are now blocked, so for most apps the
question is no longer whether it pays for itself but what replaces it.
Accelerate did two jobs. Its connection pooling is replaced by your host's
pooled connection string. Its query cache has no drop-in replacement, and on
Prisma Postgres, where hosted Accelerate still works for now, a cached
operation is listed at a higher price than a database query on every paid
plan. In our test, a 60-second cache inside the app cut a 271 ms dashboard
query to one database call a minute, at the cost of showing data up to 60
seconds old.**

```ts
// Replace Accelerate's pooling: point Prisma at your host's pooled URL
// DATABASE_URL="postgresql://app:...@pooler.example.com:6543/app"

// Replace Accelerate's cacheStrategy with a small cache in the app
const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}
// After a write that changes the dashboard: cache.delete("dashboard:30d")
```

## What we saw

PostgreSQL 17.12 on one machine, 20 December 2026. A dashboard query summed
the last 30 days of a 1-million-row orders table (93 MB) by day. We ran it
directly 200 times, then served an hour of simulated views, 10 a second,
through a cache with a 10-second and a 60-second time to live.

| Read path                 | Database queries per hour | View time p50 | Freshness after a write                    |
| ------------------------- | ------------------------- | ------------- | ------------------------------------------ |
| Query on every view       | 36,001                    | 271 ms        | Immediate                                  |
| Cache, 10-second lifetime | 358                       | under 0.01 ms | Up to 10 s old                             |
| Cache, 60-second lifetime | 60                        | under 0.01 ms | Up to 60 s old                             |
| Cache, deleted on write   | 60 plus one per write     | under 0.01 ms | Immediate, if every writer deletes the key |

The view that misses the cache still waits the full 271 ms (309 ms at p95).
One second after a write, the 60-second cache still showed the old totals;
deleting the key on write made the next view fresh.

## Why the pool and the cache split apart

### Pooling is now your host's job

Accelerate's pool kept serverless functions from opening one database
connection each. Most managed Postgres hosts include a pooled connection
string, and Prisma's own retirement guide recommends that for databases that
stay where they are. Prisma Postgres also pools on every plan, with 1,000
pooled connections per database on Starter and 5,000 on Pro.

### The cache has no replacement from Prisma

Prisma's documentation says Prisma Postgres has no query cache and that
query caching isn't on its immediate roadmap. It points to a cache
middleware in Prisma ORM 8, a release candidate as of 20 December 2026. A
cache in your own code does the same job: it decides how old a dashboard may
be, and which writes clear it.

### Operations pricing charges per statement

Prisma Postgres bills operations, one per SQL statement, whether it reads
one row or aggregates a million. That makes a cache worth something in money
as well as latency: the 271 ms dashboard costs the same operation as a
primary-key lookup.

## What a read-heavy dashboard costs

A worked month, at Prisma's list prices checked 20 December 2026: an
internal dashboard with 300,000 views a month and 6 SQL statements per view,
1.8 million operations.

| Setup                                            | Monthly price                               |
| ------------------------------------------------ | ------------------------------------------- |
| Prisma Postgres Starter, no cache                | $10 + 0.8M × $8 per million = **$16.40**    |
| Prisma Postgres Pro, no cache                    | **$49**, 10M operations included            |
| Starter, all statements through Accelerate cache | $10 + 1.74M × $0.018 per 1,000 = **$41.32** |
| Starter, shared 60-second cache in the app       | Up to 6 statements a minute: **$10**        |

Rates: [Prisma pricing](https://www.prisma.io/pricing) lists Starter at $10
a month with 1 million operations and $8 per extra million, Pro at $49 with
10 million and $2 per extra million, and Accelerate cache operations at
60,000 included, then $0.018 per 1,000 on Starter and $0.008 per 1,000 on
Pro. The Accelerate row assumes every statement sent through Accelerate is
counted there.

Sensitivity: at five times the views, 9 million operations, Starter without
a cache lists at $74 and Pro stays at $49; Pro becomes the lower price above
about 5.9 million operations a month.

## Verify it

Before you drop `cacheStrategy`, list which queries used it and how stale
each may be. Then count the statements your app sends in a day:

```sql
SELECT sum(calls) FROM pg_stat_statements;  -- needs the extension enabled
```

## On Gregale

On Gregale (we run it), an app attached to a [managed Postgres
database](/articles/managed-postgres-pricing-compared) gets a pooled
`read_write` connection string, so Prisma needs no extra pooling service;
see [connection pooling](/docs/postgres-connection-pooling). Gregale bills
database compute hours, not statements, and has no query cache, so the
in-app cache above is the way to spare a slow query. An app that sleeps
when idle starts with an empty in-memory cache, so the first view after a
wake runs the query.

Related: [Prisma P2024 connection pool timeout](/articles/prisma-p2024-connection-pool-timeout),
[Neon alternatives](/articles/neon-alternatives) and
[managed Postgres pricing compared](/articles/managed-postgres-pricing-compared).

Sources: measurements with PostgreSQL 17.12 on one machine, 20 December
2026; the [Prisma Accelerate](https://www.prisma.io/docs/accelerate)
retirement notice and [Prisma Postgres FAQ](https://www.prisma.io/docs/postgres/faq),
and the pricing page linked above, checked the same day.
