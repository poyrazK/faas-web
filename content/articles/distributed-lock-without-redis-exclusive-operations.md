**If your app already has a Postgres database, you don't need Redis to stop the
same job from running twice.** For work that takes seconds, take a transaction
lock. For work that takes minutes, use a lease row with an expiry time. For a
scheduled job, let the scheduler skip a run while the last one is still busy.
We sent ten copies of the same job to a live app at the same moment and counted
how many ran. The transaction lock and the lease let one through. A session
lock over a pooled connection, which is what many snippets online show, let all
ten through.

## What happened when ten copies arrived together

A Node.js app on Gregale with a managed Postgres database, December 30, 2026.
Each job wrote a row and then worked for three seconds.

| Copies that ran | How the job was guarded                                      | When the lock was free again                        |
| --------------- | ------------------------------------------------------------ | --------------------------------------------------- |
| **10 of 10**    | Look for an earlier run first, then start                    | There was no lock to free                           |
| **10 of 10**    | Session lock (`pg_try_advisory_lock`) on a pooled connection | Never, on its own, even after the job ended         |
| **1 of 10**     | Transaction lock (`pg_try_advisory_xact_lock`)               | Within 2.5 seconds of a crash                       |
| **1 of 10**     | Lease row that expires after 30 seconds                      | At once when the job ends, 31 seconds after a crash |

Then we ran three instances of the app and sent 30 copies at once. The
transaction lock and the lease each let one run and refused 29.

## Seconds of work: a transaction lock

```js
async function onlyOnce(pool, key, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS ok',
      [key]
    );
    if (!rows[0].ok) {
      await client.query('ROLLBACK');
      return 'busy';
    }
    await work();
    await client.query('COMMIT');
    return 'ran';
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
```

The lock belongs to the transaction, so Postgres drops it on `COMMIT`, on
`ROLLBACK` and when the connection is lost. There is no expiry to tune and no
cleanup to write. When we killed the process halfway through the job, the first
retry one second later was refused and the next one, at 2.5 seconds, got the
lock.

The price is one database connection held open for the whole job. We held one
for 200 seconds without trouble, but a long transaction also
[stops Postgres from cleaning up old rows](/articles/postgres-idle-in-transaction),
and a small connection pool fills up fast. Give the work itself a different
pool from the locks. Our first version shared one, and requests
that held a lock hung until they timed out, waiting for a second connection.

Want the second caller to wait its turn instead of being refused? Use
`pg_advisory_xact_lock`, without `try`. Every waiting request then holds a
connection too.

## Minutes of work: a lease row

```sql
CREATE TABLE leases (key text PRIMARY KEY, owner text, until timestamptz);
```

```js
const owner = crypto.randomUUID(); // a new one for every run
const { rows } = await pool.query(
  `INSERT INTO leases (key, owner, until)
   VALUES ($1, $2, now() + interval '30 seconds')
   ON CONFLICT (key) DO UPDATE
     SET owner = excluded.owner, until = excluded.until
     WHERE leases.until < now()
   RETURNING owner`,
  [key, owner]
);
if (rows.length === 0) return 'busy';

await work();
await pool.query('DELETE FROM leases WHERE key = $1 AND owner = $2', [key, owner]);
```

The insert either creates the row, takes over an expired one, or returns
nothing. No connection stays open while the job works, so this suits long jobs
and small pools.

You have to choose the expiry. If it is shorter than the job, a second copy
starts while the first still runs. If it is long, a crashed job blocks the next
one for that long: ours came back after 31 seconds with a 30-second lease. For
work of unknown length, keep the lease short and extend it while you work:

```sql
UPDATE leases SET until = now() + interval '30 seconds'
WHERE key = $1 AND owner = $2;
```

If that updates no row, another run has taken over. Stop. (We tested the lease
itself, not this extension.)

## The two traps we hit

**A session lock on a pooled connection locks nothing.** With a pooler in
transaction mode, two statements from your app can reach Postgres on two
different server connections, and callers share those connections. A session
lock belongs to the server connection. All ten of our callers were told they
had the lock. All ten unlock calls failed, because they arrived on another
connection. Afterwards the key stayed locked with no job running. PgBouncer's
own feature table lists session advisory locks as unsupported in transaction
mode, and `DATABASE_URL` on Gregale goes through a pooler in that mode, as it
does on many hosts. Use the `xact` functions there.

**An owner ID made at startup is not unique.** An app that sleeps on Gregale
wakes from a snapshot of its memory. Our three instances all came from one
snapshot, so an ID stored in a variable at startup was identical in all three,
and so was the instance ID in the environment. `crypto.randomUUID()` called
inside the request gave a different value in all 68 answers. If you want the
instance, read the `X-Faas-Instance-Id` request header, which did differ. The
[docs on random numbers after a wake](/docs/container-randomness) list what is
safe.

## A scheduled job that must not overlap

If the only thing that starts the job is a schedule, you don't need a lock:

```sh
gregale cron create --app my-app --schedule "* * * * *" --path /work --skip-if-running
```

We gave a job 90 seconds of work and ran it every minute. It started at 07:11,
07:13, 07:15, 07:17, 07:19 and 07:21, and never twice at once. The option covers
runs of that one cron. A manual trigger or a second cron calling the same path
can still overlap, and there you want one of the locks above. See
[prevent overlapping cron jobs](/articles/prevent-overlapping-cron-jobs).

## A lock is not a receipt

After the job finished, we sent the same key again, and it ran again. That's
correct: a lock says "not at the same time", not "only once ever". If a payment
webhook can arrive twice an hour apart, store its ID under a unique constraint
and skip the ones you have seen. [API idempotency keys](/articles/api-idempotency-key)
shows that pattern.

Watch the caller as well. Our 200-second job was called over HTTP, and the
caller got a `503` after 30 seconds while the job kept running and kept its
lock. A retry at that point is refused, which is what you want, but only
because the lock was there.

## When Redis is still the better choice

- You already run Redis and need thousands of short locks a second. Then
  `SET key value NX PX 30000` with a random value does the lease above in
  memory.
- Your app has no Postgres database, or its connections are the bottleneck.
- You need a lock that spans several databases.

Both a Redis lock and a lease row can expire under a job that is merely slow.
If a late writer would do damage, put the owner in the `WHERE` clause of the
final write, so a job that lost its lease can't save its result.

## Sources

Gregale results come from the production run above, on an app that was deleted
afterwards. Checked December 30, 2026:
[PostgreSQL advisory locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS),
[PgBouncer features by pooling mode](https://www.pgbouncer.org/features.html),
[Redis distributed locks](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/).
