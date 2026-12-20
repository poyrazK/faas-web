**A Next.js app on Prisma 7 opens up to 10 Postgres connections per
server process by default, plus one more for every Prisma Client that hot
reload creates in development. Your connection budget is processes ×
pool size, plus build workers, plus the migration. Create the client once
per process, set the pool size, and give the pool an acquire timeout:**

```ts
// lib/db.ts
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL,
      max: 5, // per process; the Prisma 7 default is 10
      connectionTimeoutMillis: 5_000, // the default 0 waits forever
    }),
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
```

## What we saw

Prisma 7.10.1 with `@prisma/adapter-pg` 7.10.1 on Node 26, against
PostgreSQL 16.15 on one machine, 20 December 2026. We counted connections in
`pg_stat_activity` by `application_name`:

| Test                                                       | Connections held | Time     |
| ---------------------------------------------------------- | ---------------- | -------- |
| New `PrismaClient` on each of 10 module reloads            | 10               |          |
| Same 10 reloads reusing a client on `globalThis`           | 1                |          |
| One process, 100 concurrent queries of 50 ms, default pool | 10               | 552 ms   |
| One process, same burst, `max: 2`                          | 2                | 2,587 ms |
| One process, same burst, `?connection_limit=2` in the URL  | 10               | 554 ms   |
| 8 processes, same burst each, default pool                 | 80               |          |
| 8 processes, same burst each, `max: 2`                     | 16               |          |

Each reload that builds a new client keeps its old pool open until the
process exits, which is what Next.js development hot reload does to a
module-level `new PrismaClient()`. A smaller pool didn't drop queries. They
queued in the process, and the burst took about five times longer.

We also ran `prisma generate` with `datasource.url: env('MIGRATION_DATABASE_URL')`
in `prisma.config.ts` and the variable unset. It failed with
`PrismaConfigEnvError: Cannot resolve environment variable`. Build steps
often don't receive the migration URL, so read it with
`process.env.MIGRATION_DATABASE_URL` instead, which leaves it optional.

## Where the connections come from

### 1. Prisma 7 moved the pool into the driver

Since Prisma 7, relational databases use driver adapters, and the pool
settings come from the driver. With `pg` the pool size is `max`, default 10. Prisma 6 used `connection_limit`, default physical CPUs × 2 + 1. The
acquire timeout went from 10 seconds to none, so a saturated pool waits
instead of failing. In our test a `?connection_limit=2` left in the URL from
Prisma 6 still opened 10 connections.

### 2. Every server process has its own pool

A self-hosted Next.js server is one Node process. Serverless platforms run
one process per function instance. Each holds up to `max` connections, so
the instance count multiplies the pool.

### 3. Builds and migrations connect too

Pages prerendered at build time query the database from the build
machine, which counts against the same budget during every deploy and
preview build. A migration needs a direct connection, not a pooled one.

## The budget, worked through

```
peak connections = server processes × max
                 + build processes × max      (while a build runs)
                 + 1                          (migration, while it runs)
```

With 6 server processes and the Prisma 7 default that is 60 connections
before a build starts, against `max_connections = 100` on a small database.
With `max: 5` it's 30.

Checked 20 December 2026, against Prisma's [connection pool
docs](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool)
and [Next.js help](https://www.prisma.io/docs/orm/more/help-and-troubleshooting/nextjs-help):

| Setting         | Prisma 6 (URL parameter)              | Prisma 7 with `pg` (adapter field) |
| --------------- | ------------------------------------- | ---------------------------------- |
| Pool size       | `connection_limit`, CPUs × 2 + 1      | `max`, 10                          |
| Acquire timeout | `pool_timeout`, 10 s                  | `connectionTimeoutMillis`, none    |
| Idle timeout    | `max_idle_connection_lifetime`, 300 s | `idleTimeoutMillis`, 10 s          |

## Check it on your own app

Name each pool with `application_name` in the adapter options, deploy, and
count connections while you send traffic:

```sql
SELECT application_name, state, count(*)
FROM pg_stat_activity
WHERE datname = current_database()
GROUP BY 1, 2
ORDER BY 3 DESC;
```

The count per process should stop at `max`. If it climbs with every code
change in development, a module is still creating its own client. For
migrations, keep the URL optional so builds without it still generate:

```ts
// prisma.config.ts
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: process.env.MIGRATION_DATABASE_URL },
});
```

## On Gregale

On [Gregale](/docs/deploy-nextjs) (we run it), `DATABASE_URL` for managed
PostgreSQL goes through a [transaction-mode
pooler](/docs/postgres-connection-pooling), so many instances share a few
server connections. Instances are capped by your plan, 5 on Pro, and a
rollout runs one more. Prisma's `max: 5` across 6 instances is 30 client
connections to the pooler. Migrations run once per deploy as a [release
command](/docs/postgres-migrations) with `MIGRATION_DATABASE_URL`, a direct
login that serving instances never receive. Point `prisma.config.ts` at it
and run `prisma migrate deploy` as the release command.

Related: [hosting Next.js with Postgres outside
Vercel](/articles/host-nextjs-postgres-outside-vercel), [Prisma P2024 pool
timeout](/articles/prisma-p2024-connection-pool-timeout), [Prisma
P1017](/articles/prisma-p1017-server-has-closed-the-connection) and [RDS
Proxy vs PgBouncer](/articles/rds-proxy-vs-pgbouncer).

Sources: the Prisma pages linked above and the Prisma 7.10.1 config types,
checked 20 December 2026. Results reproduced locally with Prisma 7.10.1,
`@prisma/adapter-pg` 7.10.1 and PostgreSQL 16.15.
