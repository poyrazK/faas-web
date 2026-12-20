**An indexed Postgres read is fast enough to skip Redis until requests
start queueing for database connections. In our test, one client got a
p50 of 0.06 ms from Postgres and 0.09 ms from a warm Redis cache. At 32
concurrent clients the cache cut p99 from 2.3–6.2 ms to 0.7–1.0 ms. Add a
cache when you measure that queueing, not before: every cache we tested
served some stale reads after a write, and Postgres alone served none.**

```sql
-- First, make the read you would cache an index lookup
CREATE INDEX ON products (category_id, popularity DESC);
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, name, price_cents FROM products
WHERE category_id = 7 ORDER BY popularity DESC LIMIT 20;
```

```js
// If you add the cache: write the database, then delete the key
await db.query('UPDATE products SET price_cents = $1 WHERE id = $2', [price, id]);
await redis.del(`product:${id}`); // not before the UPDATE, and not TTL alone
```

## What we saw

PostgreSQL 16.15 (`shared_buffers` 64 MB) and Redis 8.4.0 on one machine
over loopback, with node-postgres 8.23.1 (pool of 16) and ioredis 6.2.0,
on 20 December 2026. The table held 200,000 products (71 MB with indexes).
The workload was 40,000 reads: 80% by primary key, most of them from a hot
set of 2,000 ids, and 20% a top-20 list per category. The cache stored
JSON with a 60-second TTL. The shared test machine was busy, so we report
ranges over three runs.

| Setup, 32 concurrent clients | Reads/s         | p50          | p99          |
| ---------------------------- | --------------- | ------------ | ------------ |
| Postgres only                | 22,500–47,400   | 0.52–1.08 ms | 2.34–6.23 ms |
| Cache, warm (all hits)       | 116,300–147,100 | 0.17–0.21 ms | 0.69–0.96 ms |
| Cache, cold (93% hits)       | —               | —            | 2.41–3.32 ms |

| Setup, 1 client | Reads/s     | p50     | p99     |
| --------------- | ----------- | ------- | ------- |
| Postgres only   | 11,300      | 0.06 ms | 0.45 ms |
| Cache, warm     | 7,300–7,800 | 0.09 ms | 0.60 ms |

With one client, Postgres was as fast as the cache or faster: the hot rows were
in memory and the index lookup took less time than a Redis round trip plus
JSON parsing. Under concurrency the 16-connection pool became the queue,
and the cache, over a single connection, took load off it. Loopback
hides the network hop both pay in production, so real gaps are larger in
absolute terms.

Then we measured stale reads. 32 readers hit 50 hot products while 1,000
writes changed them, 2 ms apart; 50 ms after each write we checked whether
the cache still held the old value.

| Invalidation                        | Stale 50 ms after the write |
| ----------------------------------- | --------------------------- |
| TTL only (60 s)                     | 99.6–100%                   |
| Delete the key, then update the row | 4.5–12.3%                   |
| Update the row, then delete the key | 1.0–1.3%                    |
| No cache, Postgres only             | 0%                          |

Deleting before the update leaves a window in which a reader misses,
reads the old row and caches it again. Deleting after the update shrinks
that window but doesn't close it: a reader that read the old row just
before the write can still put it back. Those stale entries then live until
the TTL expires.

## When Postgres alone is enough

### 1. The read is an index lookup and the data fits in memory

Check `EXPLAIN (ANALYZE, BUFFERS)`: a plan with only shared hits and well
under a millisecond won't get much faster from a cache.

### 2. Connection waits, not queries, are the slow part

If p99 grows with concurrency while single-query time stays flat, look at
the pool first; in Python, [SQLAlchemy's QueuePool limit
error](/articles/sqlalchemy-queuepool-limit-reached) is this problem. A cache
helps here, but so does a better pool size.

### 3. Stale data has a cost

Prices, stock and permissions read straight after a write need Postgres,
or a cache with a short TTL and the update-then-delete order.

## Cache or not

Checked 20 December 2026, against the [PostgreSQL docs on resource
consumption](https://www.postgresql.org/docs/16/runtime-config-resource.html)
and the [Redis client-side caching
docs](https://redis.io/docs/latest/develop/clients/client-side-caching/):

| Situation                                 | Choice                           |
| ----------------------------------------- | -------------------------------- |
| Hot reads, low concurrency                | Postgres with the right index    |
| p99 driven by pool waits at peak          | Cache-aside for the hottest keys |
| Expensive aggregate read many times       | Materialized view or a cache     |
| Data that must reflect the last write     | Postgres                         |
| Sessions, rate counters, short-lived data | Redis                            |

## On Gregale

A [Gregale cache](/docs/redis) runs Valkey, which Redis clients use
unchanged. It is in beta on Hobby, Pro and Scale (1, 3 and 10 caches). A
128 MB cache runs in a 208 MB VM, and you pay for the VM while it runs:
about 150 GB-RAM-hours a month if it never parks, three quarters of
Hobby's 200 included, or about $7.50 at the $0.05 overage rate. A cache
with no data commands for its idle timeout (900 seconds by default) parks
with its data and wakes on the next command; an open connection pool and
`PING` don't keep it up. The cache has no disk persistence, so it must
stay a copy of Postgres, never the only copy.

Related: [Redis-compatible cache with scale to zero](/articles/redis-compatible-cache-scale-to-zero),
[fixing too many Postgres connections](/articles/fix-fastapi-postgres-too-many-connections),
[the slow first Postgres query after idle](/articles/postgres-slow-first-query-after-idle)
and [the edge response cache](/articles/declarative-edge-response-cache).

Sources: the PostgreSQL and Redis docs linked above, checked 20 December 2026. Results reproduced locally with PostgreSQL 16.15, Redis 8.4.0,
node-postgres 8.23.1, ioredis 6.2.0 and Node 26.5.
