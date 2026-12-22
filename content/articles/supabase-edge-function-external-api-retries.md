**To call an external API from a Supabase Edge Function without doing the
work twice, send the same idempotency key on every retry, and store the
request in a table before you call. A timeout doesn't mean the call failed.
In our simulator the provider accepted the request, answered too slowly, and
three attempts without a key sent three emails. With one key derived from the
order, the same three attempts sent one.**

| Scenario, one order confirmation               | Attempts | Emails sent |
| ---------------------------------------------- | -------- | ----------- |
| Retry after timeout, no key                    | 3        | 3           |
| Retry with a new random key each time          | 3        | 3           |
| Retry with the key `order-paid/1042`           | 3        | 1           |
| Stored job, worker dies after the call, no key | 2        | 2           |
| Stored job, worker dies after the call, key    | 2        | 1           |
| Control: two different orders                  | 2        | 2           |

## What we tested

On 22 December 2026 we ran a local email service in Node 26 that accepts a
request at once and answers after 600 ms. The client gave up after 200 ms and
tried again; the third answer was fast. The service remembers keys the way
Resend documents its own. Nothing was sent to a real address, and we didn't
deploy an Edge Function, so the numbers show the logic, not Supabase's or
Resend's timing.

## Why a timeout is the dangerous case

An error answer such as 422 tells you the email wasn't sent. A timeout tells
you nothing: the request may have arrived. An Edge Function adds two more
ways to lose the answer. It must respond within 150 seconds or the caller
gets a 504, and it can stop on its CPU, memory or clock limit after the
provider has already accepted the call.

## How to send with a stable key

Build the key from the event, not from the attempt. This version of
Supabase's Resend example takes an order ID and gives up on a slow answer:

```ts
import { withSupabase } from 'npm:@supabase/server@^1';

const handler = async (req: Request) => {
  const { orderId, to } = await req.json();
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
      'Idempotency-Key': `order-paid/${orderId}`,
    },
    body: JSON.stringify({
      from: 'Shop <orders@example.com>',
      to,
      subject: `Order ${orderId} is confirmed`,
      html: '<p>Thanks for your order.</p>',
    }),
  });
  return Response.json(await res.json(), { status: res.ok ? 200 : 502 });
};

export default { fetch: withSupabase({ auth: ['secret'] }, handler) };
```

`crypto.randomUUID()` inside the retry loop is the common mistake. It makes a
new key per attempt, and the second row of our table is the result.

Only a trusted caller should reach this function, which is why it accepts the
secret key and not a user's token. Otherwise anyone signed in could choose
the recipient.

## Why a key alone isn't enough

A key protects the retries that happen. If the function stops before the
first retry, nobody tries again. Write the intent down in the same
transaction as the order:

```sql
create table email_outbox (
  idempotency_key text primary key,   -- order-paid/1042
  payload jsonb not null,
  state text not null default 'pending' check (state in ('pending', 'sent')),
  attempts int not null default 0,
  provider_id text
);
```

A scheduled function reads pending rows, sends each with its stored key, and
marks it sent. In our run the worker died after the provider accepted the
email and before the row changed. The next run sent the request again. Without
a key that made a second email; with it, the service returned the first
email's ID.

Supabase Cron can call the function every minute, and Supabase Queues can
replace the table. A queue delivers a message again if it isn't deleted in
time, so the key is still needed.

## How long a key protects you

Resend keeps keys for 24 hours. In our simulator, the same key at 23 hours
sent nothing new, and at 25 hours it sent a second email. So:

- Stop retrying before the provider forgets the key, and alert a person.
- Before replaying an old job by hand, look up `provider_id` first.
- For a provider without keys, search for your own reference before you
  resend. If it has no search either, accept that a duplicate is possible and
  decide which is worse, a duplicate or a gap.

## Which failures to retry

| Answer                    | What to do                                     |
| ------------------------- | ---------------------------------------------- |
| Timeout, connection reset | Retry with the same key                        |
| 429                       | Wait as long as `Retry-After` says, then retry |
| 500, 502, 503             | Retry with growing pauses                      |
| 400, 401, 403, 422        | Stop; fix the request or the key               |

## Verify it

Point the function at a small test server that waits longer than your
timeout, then answers. Run one order through it, and count what the server
received by key. You want several requests, one key and one stored email. Then
kill the function between the send and the update, and count again.

## On Gregale

Gregale (we run it) can take over the receiving side: [durable inbound
webhooks](/articles/durable-inbound-webhooks-scale-to-zero) store an event
and retry your app until it answers, even while the app is paused, and
[crons](/docs/crons) call an endpoint on a schedule to drain an outbox table.
Neither makes a third-party call safe to repeat; the key does that on any
platform. If the function is small and already on Supabase, this fix belongs
there.

Related: [designing an API idempotency key](/articles/api-idempotency-key),
[which Edge Functions should move to a worker](/articles/supabase-edge-functions-limits-when-to-use-worker) and
[GitHub webhook redelivery](/articles/github-webhook-redelivery-idempotency).

Sources: our simulator; Supabase's [email
example](https://supabase.com/docs/guides/functions/examples/send-emails) and
[function limits](https://supabase.com/docs/guides/functions/limits);
[Resend idempotency
keys](https://resend.com/docs/dashboard/emails/idempotency-keys).
