**`ERROR: could not serialize access due to concurrent update` (SQLSTATE
`40001`) means PostgreSQL cancelled your transaction because another
transaction changed a row this one was about to update, and yours runs at
`REPEATABLE READ` or `SERIALIZABLE`.** Nothing is corrupt and nothing was
written. Retry the whole transaction from `BEGIN`, a few times with a short
random backoff. If the transaction only adjusts a counter or a balance, one
conditional `UPDATE` at the default `READ COMMITTED` level avoids the error.

Retry this whole block when it fails with `40001`:

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT stock FROM inventory WHERE sku = 'mug';
UPDATE inventory SET stock = 9 WHERE sku = 'mug';  -- value computed by the app
INSERT INTO orders (sku, qty) VALUES ('mug', 1);
COMMIT;
```

Or let the database do the arithmetic and check the result:

```sql
UPDATE inventory SET stock = stock - 1
WHERE sku = 'mug' AND stock >= 1
RETURNING stock;
-- no row returned: sold out
```

## What we saw

We ran two sessions against PostgreSQL 16.15 on 19 December 2026. Session A
began a `REPEATABLE READ` transaction and read the stock. Session B updated
the same row and committed. When A tried to update the row:

```text
ERROR:  could not serialize access due to concurrent update
```

At `SERIALIZABLE`, two transactions that each read rows the other one then
changed (write skew: no row was written by both) failed differently:

```text
ERROR:  could not serialize access due to read/write dependencies among transactions
DETAIL:  Reason code: Canceled on identification as a pivot, during write.
HINT:  The transaction might succeed if retried.
```

Then we sent 20 concurrent buyers at a product with 10 in stock. Each buyer
read the stock, computed the new value in Node.js and wrote it back, the way
ORM code often does:

| Run                                                       | Sold | Failed with 40001 | Retries          | Stock left | Orders          |
| --------------------------------------------------------- | ---- | ----------------- | ---------------- | ---------- | --------------- |
| `READ COMMITTED`, read then write                         | 20   | 0                 | none             | 7          | 20 (oversold)   |
| `REPEATABLE READ`, no retry                               | 2    | 18                | none             | 8          | 2               |
| `REPEATABLE READ`, retry up to 5 times with backoff       | 10   | 0                 | 36 and 39 (runs) | 0          | 10, 10 sold out |
| `SERIALIZABLE`, same retry loop                           | 10   | 0                 | 37               | 0          | 10, 10 sold out |
| `READ COMMITTED`, conditional `UPDATE … WHERE stock >= 1` | 10   | none              | none needed      | 0          | 10, 10 sold out |

The first row is the bug the error protects you from. At `READ COMMITTED`
the read-then-write pattern raised no error at all, took 20 orders for 10
mugs and left the stock at 7: concurrent buyers overwrote each other's
writes. Stricter isolation turned those lost updates into `40001` errors.
Without a retry, 18 of 20 customers got an error page. With a retry, every
buyer got a correct answer.

## Common causes

### 1. Two transactions updated the same row

At `REPEATABLE READ` a transaction works from a snapshot taken at its first
statement. If another transaction commits a change to a row after that
snapshot, and this one then tries to update or delete the row (or lock it
with `SELECT … FOR UPDATE`), PostgreSQL can't apply the change on top of a
version it never saw. It raises `40001` instead. Hot rows cause most of it:
an inventory count, an account balance, a counter, a "last seen" column.

### 2. Serializable found a dangerous pattern

At `SERIALIZABLE` PostgreSQL also tracks reads. If two or more concurrent
transactions read data the others then change, in a pattern that no serial
order could produce, it cancels one. This catches write skew that
`REPEATABLE READ` lets through. The `DETAIL` line names the reason. It can
also cancel a transaction that would in fact have been safe, so expect a
higher retry rate than at `REPEATABLE READ`.

### 3. The retry covers one statement, not the transaction

A retry has to start again from `BEGIN` and redo the reads, because the
values the transaction read are what went stale. Retrying only the failed
`UPDATE` inside the same transaction fails, since the transaction is
already aborted. Retrying with the old values computed in application code
writes stale data.

### 4. The framework set the isolation level

If nobody on the team chose `REPEATABLE READ`, check the ORM and driver
settings: an engine-wide isolation level, a per-transaction option, or a
default inherited from another database. PostgreSQL's own default is
`READ COMMITTED`.

## Retry it safely

Retry only on SQLSTATE `40001`, and `40P01` (deadlock) if you like the same
treatment there. This is the loop from our test, using `node-postgres`:

```js
for (let attempt = 1; attempt <= 5; attempt++) {
  const c = await pool.connect();
  try {
    await c.query('begin isolation level repeatable read');
    const { rows } = await c.query("select stock from inventory where sku='mug'");
    if (rows[0].stock < 1) {
      await c.query('rollback');
      return 'sold out';
    }
    await c.query("update inventory set stock = $1 where sku='mug'", [rows[0].stock - 1]);
    await c.query("insert into orders (sku, qty) values ('mug', 1)");
    await c.query('commit');
    return 'sold';
  } catch (e) {
    await c.query('rollback').catch(() => {});
    if (e.code !== '40001' || attempt === 5) throw e;
    await new Promise((r) => setTimeout(r, Math.random() * 20 * 2 ** attempt));
  } finally {
    c.release();
  }
}
```

- Cap the attempts. Under heavy contention on one row, unbounded retries
  pile up.
- Add random jitter, so retries from the same burst don't collide again.
- Send emails, charge cards and call other services after `COMMIT`. A
  transaction that gets retried runs its code more than once.
- PostgreSQL's docs note that some unique-key (`23505`) and exclusion
  (`23P01`) failures can also come from concurrent transactions and may be
  worth retrying, but only where your application can tell they aren't a
  real duplicate.

## Choose a fix

Checked 19 December 2026, against PostgreSQL's isolation docs:

| Fix                                                    | Errors you handle | Good for                                                  |
| ------------------------------------------------------ | ----------------- | --------------------------------------------------------- |
| One conditional `UPDATE … RETURNING` at read committed | None              | Counters, stock, balances where one row holds the rule    |
| `SELECT … FOR UPDATE` first, at read committed         | Deadlocks, rarely | Several statements that must see the row unchanged        |
| `REPEATABLE READ` plus a retry loop                    | `40001`           | Reads several rows and writes based on all of them        |
| `SERIALIZABLE` plus a retry loop                       | `40001`           | Rules spread across rows (write skew) that you can't lock |

Locking rows in different orders across transactions can deadlock; see
[deadlock detected](/articles/postgres-deadlock-detected) for the ordering
rule.

## On Gregale

A managed database's `read_write` URL goes through a
[transaction-mode pooler](/docs/postgres-connection-pooling), so each
transaction keeps one server connection from `BEGIN` to `COMMIT`. Set the
isolation level on the transaction itself, with
`BEGIN ISOLATION LEVEL REPEATABLE READ` or your driver's per-transaction
option. A session-level `SET` outside a transaction doesn't carry to the
next transaction through the pooler.

To find out how often the retry loop runs against production-sized data,
run your load test on a [branch](/docs/postgres-branches) with a lifetime:

```sh
gregale postgres branch orders pr-42 --ttl 1d
```

Related: [deadlock detected](/articles/postgres-deadlock-detected),
[statement timeout](/articles/postgres-statement-timeout),
[idempotency keys for API retries](/articles/api-idempotency-key) and
[idle in transaction](/articles/postgres-idle-in-transaction).

Sources: PostgreSQL's [transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
and [serialization failure handling](https://www.postgresql.org/docs/current/mvcc-serialization-failure-handling.html)
docs and its [error codes appendix](https://www.postgresql.org/docs/current/errcodes-appendix.html),
checked 19 December 2026. Errors and counts reproduced locally with
PostgreSQL 16.15 and node-postgres 8.
