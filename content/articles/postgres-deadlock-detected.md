**`ERROR: deadlock detected` (SQLSTATE `40P01`) means two or more
transactions were each waiting for a lock the other held, so PostgreSQL
cancelled one of them to let the rest finish.** It usually comes from two
code paths that update the same rows in a different order. The cancelled
transaction is rolled back and can be retried. The lasting fix is to lock
rows in one fixed order, for example by primary key, in every code path
that touches them.

Lock both rows in id order before changing either:

```sql
BEGIN;
SELECT id FROM accounts WHERE id = ANY('{2,1}') ORDER BY id FOR UPDATE;
UPDATE accounts SET balance = balance - 5 WHERE id = 2;
UPDATE accounts SET balance = balance + 5 WHERE id = 1;
COMMIT;
```

Find the statements involved in the server log, where PostgreSQL prints
them:

```sh
grep -A6 'deadlock detected' postgresql.log
```

## What we saw

Two sessions on PostgreSQL 16.15, 19 December 2026. Session 1 moved money
from account 1 to account 2; session 2 moved money from account 2 to
account 1 at the same time. Each locked its first row, then waited for the
other's. After one second, the client of session 2 got:

```text
ERROR:  deadlock detected
DETAIL:  Process 28461 waits for ShareLock on transaction 945; blocked by process 28454.
Process 28454 waits for ShareLock on transaction 946; blocked by process 28461.
HINT:  See server log for query details.
CONTEXT:  while updating tuple (0,1) in relation "accounts"
```

The client error names processes and transactions, not your queries. The
server log had the rest, including both transactions' statements and how
long the detector waited:

```text
LOG:  process 28461 detected deadlock while waiting for ShareLock on transaction 945 after 1000.913 ms
...
Process 28461: begin; update accounts set balance = balance - 5 where id = 2; ...
Process 28454: begin; update accounts set balance = balance - 10 where id = 1; ...
```

The one-second wait is `deadlock_timeout`, 1s by default: PostgreSQL checks
for a cycle only after a lock wait lasts that long, so every deadlock costs
at least that much time before the error.

Then we ran money transfers among 4 accounts from Node.js: 8 workers, 25
random transfers each, every transfer updating the sender first and the
receiver second.

| Lock order                                              | Committed | Deadlocks | Time   | Total balance after |
| ------------------------------------------------------- | --------- | --------- | ------ | ------------------- |
| Whatever order the transfer named (sender first)        | 98        | 59        | 41.2 s | 10000 (correct)     |
| Both rows locked by id first (`ORDER BY id FOR UPDATE`) | 140       | 0         | 0.1 s  | 10000 (correct)     |

No money was lost either way: PostgreSQL rolled back each cancelled
transfer completely. The cost was 59 failed requests and a run that took
about 400 times as long, most of it spent waiting out `deadlock_timeout`.

## Common causes

### 1. Two code paths update the same rows in opposite orders

Transfers between two accounts, swapping two items, updating a parent then
a child in one place and a child then a parent in another. Any transaction
that holds one row lock while it asks for a second can deadlock with one
doing the reverse. Sort the rows by key and lock them in that order, or
update them in a single statement.

### 2. Batch updates in an unspecified order

`UPDATE … WHERE id IN (…)` from two jobs, or two bulk upserts with
overlapping keys, can visit rows in different orders. Sort the input by
key in the application, or lock first with `SELECT … ORDER BY id FOR UPDATE`.

### 3. Foreign keys take locks too

Inserting a child row takes a `FOR KEY SHARE` lock on the parent row it
references. A transaction that inserts children and then updates the
parent can deadlock with another doing the same for the same parent. Update
the parent first, or lock it first.

### 4. Long transactions widen the window

A deadlock needs two transactions holding locks at the same time. A
transaction that holds locks while it calls an HTTP API, sleeps or waits on
a user gives the cycle much more time to form. Keep slow work outside the
transaction; [idle in transaction](/articles/postgres-idle-in-transaction)
covers the related case of sessions that never commit.

## Retry or fix

Checked 19 December 2026:

| Approach                         | Deadlocks                                   | When to use it                                              |
| -------------------------------- | ------------------------------------------- | ----------------------------------------------------------- |
| Retry the transaction on `40P01` | Still happen                                | Always, as a safety net: deadlocks can't be ruled out fully |
| Lock rows in primary key order   | Gone for that path                          | Transfers, swaps, any multi-row update                      |
| One statement instead of several | Usually gone                                | Bulk updates you can express in one `UPDATE … FROM`         |
| `lock_timeout`                   | Turned into `55P03` errors after your limit | When you'd rather fail fast than wait                       |

A retry has to re-run the whole transaction from `BEGIN`; see
[could not serialize access](/articles/postgres-could-not-serialize-access-due-to-concurrent-update)
for a retry loop with backoff. Don't lower `deadlock_timeout` much to make
errors arrive sooner: the check itself costs work, and that's why
PostgreSQL waits before running it.

## On Gregale

When a managed database slows down, read who blocks whom while it happens:

```sh
gregale postgres incident get orders --app checkout --env production --lock-details --json
```

`--lock-details` samples the database's lock waiters and groups them by the
process blocking them, the blockers affecting the most waiters first. See
[Postgres incident triage](/docs/postgres-incident-triage).

After a deploy, a promotion comparison reports retained counts of deadlocks
(`40P01`), lock-unavailable errors (`55P03`) and cancelled queries
(`57014`) before and after the change. Collection is opt-in and bounded, so
the counts can be incomplete. Add `--sqlstate 40P01` to the error drill-down
to see only deadlocks. See [query regressions](/docs/postgres-query-regressions).

Related: [could not serialize access](/articles/postgres-could-not-serialize-access-due-to-concurrent-update),
[statement timeout](/articles/postgres-statement-timeout),
[idle in transaction](/articles/postgres-idle-in-transaction) and
[distributed locks without Redis](/articles/distributed-lock-without-redis-exclusive-operations).

Sources: PostgreSQL's [explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html)
(deadlocks), [lock management settings](https://www.postgresql.org/docs/current/runtime-config-locks.html)
and [error codes](https://www.postgresql.org/docs/current/errcodes-appendix.html)
docs, checked 19 December 2026. Errors, log lines and counts reproduced
locally with PostgreSQL 16.15 and node-postgres 8.
