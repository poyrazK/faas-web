**Prisma's `P1001: Can't reach database server at host:port` means Prisma
never got a working network connection to PostgreSQL: the host name didn't
resolve, nothing accepted the connection, or the connection attempt timed
out.** Credentials and the database name haven't been checked yet at that
point; those failures have their own codes (`P1000`, `P1003`). When it works
on your laptop but fails in a deploy, the deploy is almost always using a
different URL or a different network: `localhost` or a Docker service name
that only exists locally, a private host the build step can't reach, or a
port the platform's firewall blocks.

Check which host and port the failing environment actually uses, then
test that exact pair from the same place:

```sh
node -e 'const u = new URL(process.env.DATABASE_URL); console.log(u.hostname, u.port || 5432)'
npx prisma migrate status
```

## What we saw

We pointed Prisma 6.19.3 at five broken URLs on 19 December 2026 and ran a
query at runtime and `prisma migrate status` from the CLI:

| URL problem                                  | Runtime error  | CLI error                                                              |
| -------------------------------------------- | -------------- | ---------------------------------------------------------------------- |
| Host doesn't resolve (`db.internal.invalid`) | after 907 ms   | `P1001: Can't reach database server at db.internal.invalid:5432`       |
| Nothing listening on the port                | after 8 ms     | `P1001`                                                                |
| Packets dropped, `connect_timeout=3`         | after 3,012 ms | `P1001`                                                                |
| `sslmode=require`, server without TLS        | after 9 ms     | `P1011: Error opening a TLS connection: … server does not support TLS` |
| Database doesn't exist                       | after 10 ms    | `P1003: Database nosuchdb does not exist`                              |

The full CLI error for a host that doesn't resolve:

```text
Error: P1001: Can't reach database server at `db.internal.invalid:5432`

Please make sure your database server is running at `db.internal.invalid:5432`.
```

The time it takes tells you which network problem you have. A refused
connection fails in milliseconds. A firewall that silently drops packets
fails only when the connect timeout runs out: 3 seconds here because we
set `connect_timeout=3`, longer with the default. A DNS failure lands in
between.

How the error reaches your code depends on the Prisma version:

| Prisma                                                   | Call                       | What you catch                                                                                       |
| -------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------- |
| 6.19.3                                                   | `prisma.$connect()`        | `PrismaClientInitializationError` with `errorCode` `P1001`                                           |
| 6.19.3                                                   | first query (lazy connect) | `PrismaClientInitializationError`, `errorCode` undefined, message "Can't reach database server at …" |
| 7.10.1 with `@prisma/adapter-pg`                         | model query                | `PrismaClientKnownRequestError` with `code` `P1001`                                                  |
| 7.10.1 with `@prisma/adapter-pg`                         | `$queryRaw`                | `P2010` "Raw query failed. Code: N/A. Message: Can't reach database server at …"                     |
| 7.10.1, packets dropped, `connectionTimeoutMillis: 3000` | `$queryRaw`                | "Connection terminated due to connection timeout" after 3,047 ms                                     |

With Prisma 7 the driver adapter makes the connection, so the error text
and timeout come from `pg`. Code that checks `e.errorCode === 'P1001'`
after an upgrade silently stops matching. The CLI (`migrate deploy`,
`migrate status`) still reported `P1001` and `P1011` on both versions.

One more Prisma 7 detail: with `sslmode=require` in the URL, `pg` 8 printed
a warning that `prefer`, `require` and `verify-ca` are treated as
`verify-full`, and that `uselibpqcompat=true&sslmode=require` gives
libpq's meaning instead. A URL that worked with Prisma 6 can fail
certificate checks after the switch.

## Common causes

### 1. The URL points at something only your machine has

`localhost`, `127.0.0.1`, `host.docker.internal` or a Compose service name
like `db` work on a laptop and resolve to nothing, or to the wrong
machine, in a deploy. In a container, `localhost` is the container itself.
Print the host the deploy sees, as above.

### 2. Migrations run during the build

`prisma migrate deploy` in a Dockerfile `RUN` step or a build script runs
where the database often isn't reachable: build machines usually can't
reach a private network, and on many platforms build steps don't get
runtime secrets. Run migrations in a release or pre-deploy step instead.
`prisma generate` doesn't need a database and can stay in the build.

### 3. A firewall or allowlist drops the connection

Managed databases often accept connections only from listed IP ranges or
from inside a private network. Packets from anywhere else are dropped, so
you wait for the full connect timeout before `P1001`. Check the
database's allowlist and whether the app's outbound traffic leaves from a
fixed address. A firewall that rejects instead of dropping answers at once;
from Node.js that shows up as [EHOSTUNREACH](/articles/ehostunreach-no-route-to-host)
or a refused connection.

### 4. The platform blocks the outbound port

Some hosts allow outbound traffic only to ports 80 and 443. A database on
5432 is then unreachable from the app even though the host resolves. Mail
servers hit the same wall on port 25, where it shows up as
[Expected response code 220 but got an empty response](/articles/expected-response-code-220-empty-response).

### 5. The database is asleep or still starting

A database that scales to zero or is restarting can refuse or drop the
first connection. Raise `connect_timeout` in the URL a little, and retry
start-up connections instead of failing the whole deploy on the first
attempt.

## On Gregale

Run `prisma migrate deploy` as a release command, not in the build. The
release task runs once per deploy, after the build and before the new
version serves, with a `migration` login that
[connects directly](/docs/postgres-migrations). See
[run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic)
for a working setup:

```yaml
release:
  command: npm run migrate
```

Your app's traffic to its own managed database is always allowed. To reach
a different PostgreSQL server on port 5432, the app has to declare that
outbound port, which Pro and Scale allow:

```sh
gregale app egress-ports add 5432
```

Without it, an app can open TCP connections to public hosts on ports 80
and 443 only. Connect by host name, not IP address: Gregale's resolver
allows the addresses each lookup returns, and a connection to an IP
address the app never looked up is refused. See
[networking](/docs/networking).

If a release command fails, the deploy fails and the previous version keeps
serving. `gregale postgres doctor orders --app my-api` shows the result of
the latest release command; see
[fix a failed release command](/docs/release-command-failures).

Related: [run Prisma migrate deploy before traffic](/articles/prisma-migrate-deploy-before-traffic),
[Prisma P3018 migration failed](/articles/prisma-p3018-migration-failed),
[migrate deploy vs db push](/articles/prisma-migrate-deploy-vs-db-push) and
[slow first query after idle](/articles/postgres-slow-first-query-after-idle).

Sources: Prisma's [error reference](https://www.prisma.io/docs/orm/reference/error-reference),
[PostgreSQL connector](https://www.prisma.io/docs/orm/overview/databases/postgresql)
and [driver adapters](https://www.prisma.io/docs/orm/overview/databases/database-drivers)
docs, and PostgreSQL's [libpq SSL support](https://www.postgresql.org/docs/current/libpq-ssl.html),
checked 19 December 2026. Errors and timings reproduced locally with Prisma
6.19.3, Prisma 7.10.1 with `@prisma/adapter-pg`, and PostgreSQL 16.15.
