**An idempotency key is a unique value the client sends with a request,
usually in an `Idempotency-Key` header, so the server can tell a retry from
a new request and return the first result instead of doing the work
twice.** To make it reliable, store the key in the same database
transaction as the work, claim it before doing anything (an
`INSERT … ON CONFLICT DO NOTHING` on a unique key), save the response, and
compare a hash of the request body so a reused key with different content
is rejected. Checking whether the key exists and then doing the work, as two
separate steps, still double-charges when two retries arrive together.

```sql
CREATE TABLE idempotency_keys (
  key          text PRIMARY KEY,
  request_hash text NOT NULL,
  status_code  int,
  body         jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);
```

```js
await c.query('begin');
const claim = await c.query(
  'insert into idempotency_keys (key, request_hash) values ($1, $2) on conflict (key) do nothing returning key',
  [key, sha256(rawBody)]
);
if (claim.rowCount === 0) {
  await c.query('rollback');
  const prev = await readKey(key);
  if (prev.request_hash !== sha256(rawBody))
    return send(422, 'key reused with a different request');
  if (prev.status_code == null) return send(409, 'request with this key still in progress');
  return send(prev.status_code, prev.body); // replay
}
const charge = await c.query('insert into charges (amount_cents) values ($1) returning id', [
  amount,
]);
await c.query('update idempotency_keys set status_code = 201, body = $2 where key = $1', [
  key,
  { charge_id: charge.rows[0].id },
]);
await c.query('commit');
```

## What we saw

We built a payments endpoint in Node.js with PostgreSQL 16.15 on 19
December 2026, and sent it the four situations retries create. The handler
took 300 ms per charge. Two charges were the correct outcome.

1. **Lost response.** The client gave up after 100 ms and retried; the
   server had already charged.
2. **Double submit.** Two identical requests with the same key at the same
   moment, like a double click.
3. **Later retry** of the double-submitted request.
4. **Same key, different amount**, a client bug.

| Server design                                  | 1. Lost response retry | 2. Double submit A / B              | 3. Later retry | 4. Same key, new amount | Charges (2 correct) |
| ---------------------------------------------- | ---------------------- | ----------------------------------- | -------------- | ----------------------- | ------------------- |
| No key                                         | Second charge          | Two charges                         | New charge     | New charge              | 6                   |
| Check for the key, then charge, then save      | Replayed               | Two charges                         | Replayed       | Replayed the old answer | 3                   |
| Claim the key first, in the charge transaction | `201` replayed         | One charge; B waited, then replayed | Replayed       | `422`                   | 2                   |

Without keys, every retry was a new charge: 6 instead of 2. Check-then-insert
handled the slow retries, but both double-submit requests checked before
either had saved the key, and both charged. It also replayed an old
answer to a request with a different amount, because it never compared the
request.

Claiming the key first fixed both. Request B's `INSERT` of the same key
waited on A's uncommitted row; when A committed, B's insert did nothing,
and B returned A's stored answer:

```text
double submit A: 201 {"charge_id":"2"}
double submit B: 201 replayed {"charge_id":"2"}
same key, new amount: 422 {"error":"idempotency key reused with a different request"}
```

Because the key and the charge commit together, a crash between them
can't leave a charge without a key, or a key without a charge.

## Common mistakes

### 1. Check, then act

`SELECT` the key, and if it's not there, do the work and save the key.
Two concurrent requests both see "not there". Claim the key with a unique
constraint before doing the work.

### 2. Saving the key outside the work's transaction

If the charge commits and the process dies before the key is saved, the
retry charges again. If the key is saved and the charge fails, the retry
replays an answer for work that never happened. Keep both in one
transaction, or record the key's state and finish or roll back on retry.

### 3. Not comparing the request

A key reused with a different body is a client bug. Replaying the old
answer hides it. Store a hash of the body and return an error on a
mismatch.

### 4. Side effects outside the database

An email or a call to another API can't be rolled back with your
transaction. Record the intent in the transaction, and send the email from
a job that runs after commit and is itself idempotent. When calling an API
that accepts idempotency keys, pass your key through, or derive one from it.

### 5. Keeping keys forever, or not long enough

Keys need to outlive your clients' retry window, and no longer. Delete old
rows on a schedule.

## How others define it

Checked 19 December 2026:

| Source                                    | Key lifetime                    | Reused key, different request | Same key while the first is running |
| ----------------------------------------- | ------------------------------- | ----------------------------- | ----------------------------------- |
| IETF draft `Idempotency-Key` header (-09) | Left to the server              | `422 Unprocessable Content`   | `409 Conflict`                      |
| Stripe API v1                             | Removed after at least 24 hours | Error: parameters must match  | Not saved; the request conflicts    |
| The claim-first design above              | Your choice                     | `422`                         | Waits for the first, then replays   |

Waiting, as our design does, and answering `409` right away are both
reasonable; `409` frees the server sooner, and the client retries.

## On Gregale

Gregale's async invocations, in beta on Hobby, Pro and Scale, take an
`Idempotency-Key` header (`--idempotency-key` in the CLI). For 24 hours, a
second request with the same key returns the original answer and the
header `Idempotent-Replayed: true` instead of starting another invocation.
See [async invocations](/docs/async-invocations).

Inbound webhook endpoints record each event id and answer a repeat with
`"duplicate": true` instead of delivering it twice. Gregale doesn't
deduplicate on the body, because separate events can be byte-identical, so
a handler that must not run twice for the same change should also be
idempotent on a field of the payload, such as the order id. See
[inbound webhooks](/docs/inbound-webhooks).

Your own API's endpoints are your code, so the claim-first pattern above is
what makes them safe to retry, on Gregale or anywhere else.

Related: [GitHub webhook redelivery and idempotency](/articles/github-webhook-redelivery-idempotency),
[could not serialize access](/articles/postgres-could-not-serialize-access-due-to-concurrent-update),
[retry a failed workflow step](/articles/retry-failed-workflow-step),
[calling an external API from a Supabase Edge Function](/articles/supabase-edge-function-external-api-retries) and
[422 Unprocessable Entity](/articles/422-unprocessable-entity).

Sources: the IETF draft [The Idempotency-Key HTTP Header Field](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/)
(-09), Stripe's [idempotent requests](https://docs.stripe.com/api/idempotent_requests)
docs and PostgreSQL's [INSERT … ON CONFLICT](https://www.postgresql.org/docs/current/sql-insert.html)
docs, checked 19 December 2026. Request outcomes reproduced locally with
Node.js 26.5.0, node-postgres 8 and PostgreSQL 16.15.

In [our refund workflow](/articles/build-refund-approval-that-waits-days), the payment call arrived twice, and this key was what saved the money.

For the calling side, with deadlines and retries between two of your own services, see [how to retry without charging twice](/articles/timeouts-retries-between-services-without-charging-twice).

One event for several apps needs the same care: each of them can see it twice. See [events between your apps](/features/events).
