**`TimeoutError: QueuePool limit of size 5 overflow 10 reached, connection
timed out, timeout 30.00` means every connection in that SQLAlchemy
engine's pool was checked out, and a request waited `pool_timeout` seconds
for one without getting it.** Either connections aren't being returned
(a `Session` or `Connection` that's never closed), or more requests run
at once in that process than the pool allows. Raising `pool_size` only
helps in the second case, and every process gets its own pool, so the
database sees processes × (`pool_size` + `max_overflow`) connections.

Return connections with context managers:

```python
from sqlalchemy.orm import Session

with Session(engine) as session:   # closed even when the handler raises
    session.execute(...)
    session.commit()
```

Size the pool from the concurrency one process actually has:

```python
engine = create_engine(
    url,
    pool_size=5,          # connections kept open
    max_overflow=5,       # extra connections under load, closed after use
    pool_timeout=10,      # seconds to wait before TimeoutError
    pool_pre_ping=True,   # test a connection before handing it out
)
```

## What we saw

SQLAlchemy 2.1.10 with psycopg 3.3.10 and PostgreSQL 16.15, 19 December 2026. A plain `create_engine(url)` used `QueuePool` with `pool_size` 5,
`max_overflow` 10 and `pool_timeout` 30 seconds.

**Too much concurrency.** An engine with `pool_size=2, max_overflow=1,
pool_timeout=2`, and five threads each running a 3-second query:

```text
worker 0: ok after 3.0s
worker 1: ok after 3.0s
worker 2: ok after 3.0s
worker 3: TimeoutError after 2.0s: QueuePool limit of size 2 overflow 1 reached, connection timed out, timeout 2.00 (Background on this error at: https://sqlalche.me/e/21/3o7r)
worker 4: TimeoutError after 2.0s: QueuePool limit of size 2 overflow 1 reached, …
```

Three connections, three queries; the other two waited exactly
`pool_timeout` and failed. The exception class is
`sqlalchemy.exc.TimeoutError`.

**A leak.** With `pool_size=2, max_overflow=0, pool_timeout=1`, each
"request" opened a `Session`, ran `SELECT 1` and never closed it:

```text
request 0: ok, checked out=1
request 1: ok, checked out=2
request 2: TimeoutError: QueuePool limit of size 2 overflow 0 reached, connection timed out, timeout 1.00
```

Nothing was slow. The third request failed because the first two still
held their connections, and they would hold them until garbage collection
or process exit. In a real app the same thing shows up as a service that
works after a restart and starts timing out once traffic has leaked
enough sessions.

**Many processes.** Four worker processes, each with a default engine
holding 15 connections (5 plus 10 overflow), made 60 server connections.
PostgreSQL's default `max_connections` is 100, with 3 of those kept for
superusers, so three more such processes, or a second replica of the API,
are enough to get `FATAL: sorry, too many clients already` from the
database itself.

## Common causes

### 1. Sessions or connections never closed

A `Session()` created without `with` and without `close()` on every path,
an exception that skips `close()`, a generator dependency in FastAPI
without `try`/`finally`, or a background task that keeps a session from
the request. `engine.pool.status()` and `engine.pool.checkedout()` show
how many are out right now; a number that only grows means a leak.

### 2. More threads or tasks than connections

Gunicorn's threaded workers, a thread pool, or many FastAPI requests that
each need a connection: if one process runs more concurrent database work
than `pool_size + max_overflow`, the extra requests wait and then time
out. Match the pool to the process's concurrency, or lower the
concurrency.

### 3. Slow queries holding connections

A connection is busy for the whole query, and for the whole transaction.
Slow queries, long transactions, and transactions that wait on an HTTP
call keep connections out of the pool. Fix the query, or keep slow work
outside the transaction.

### 4. Raising the pool until the database runs out

Each process and each replica has its own pool. Ten replicas with a
`pool_size` of 20 can open 200 connections before overflow. That's how a
QueuePool fix turns into
[too many connections](/articles/fix-fastapi-postgres-too-many-connections).

## Size the pool

Checked 19 December 2026, against SQLAlchemy 2.1's pooling docs:

| Setting         | Default | What it does                                                           |
| --------------- | ------- | ---------------------------------------------------------------------- |
| `pool_size`     | 5       | Connections kept open in the pool                                      |
| `max_overflow`  | 10      | Extra connections allowed when the pool is empty; closed when returned |
| `pool_timeout`  | 30      | Seconds a checkout waits before `TimeoutError`                         |
| `pool_recycle`  | -1      | Replace connections older than this many seconds                       |
| `pool_pre_ping` | False   | Test each connection on checkout and replace dead ones                 |
| `NullPool`      | —       | No pooling: open and close a connection per checkout                   |

A budget that holds: add up processes × (`pool_size` + `max_overflow`)
over every replica, worker and cron job, and keep the total under the
database's `max_connections`, minus a few for admin and migrations. When
that doesn't fit, put a pooler such as PgBouncer in transaction mode in
front of the database and keep each process's pool small.

## On Gregale

A managed database's `read_write` URL already goes through a
[transaction-mode pooler](/docs/postgres-connection-pooling): many app
instances share a few server connections. Gregale's guide says to keep the
client pool small, a few connections per instance, and as a rule of thumb
to set the pool's maximum to your instance's concurrency. A large client
pool only adds idle connections.

```python
# pool_size: the number of requests one instance handles at once
engine = create_engine(os.environ["DATABASE_URL"], pool_size=5, max_overflow=0)
```

Session state doesn't carry between transactions through the pooler, so
use `SET LOCAL` inside a transaction instead of `SET`. If serving code
needs session state, such as `LISTEN`, a `session` credential connects
directly; a `session` login allows at most 42 connections across every
instance of the app.

Related: [fix FastAPI and Postgres too many connections](/articles/fix-fastapi-postgres-too-many-connections),
[Gunicorn workers](/articles/gunicorn-workers),
[idle in transaction](/articles/postgres-idle-in-transaction) and
[statement timeout](/articles/postgres-statement-timeout).

Sources: SQLAlchemy's [connection pooling](https://docs.sqlalchemy.org/en/21/core/pooling.html),
[engine configuration](https://docs.sqlalchemy.org/en/21/core/engines.html)
and [error 3o7r](https://docs.sqlalchemy.org/en/21/errors.html#error-3o7r)
docs, and PostgreSQL's [connection settings](https://www.postgresql.org/docs/current/runtime-config-connection.html),
checked 19 December 2026. Errors and counts reproduced locally with
SQLAlchemy 2.1.10, psycopg 3.3.10 and PostgreSQL 16.15.
