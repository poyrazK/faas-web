**Give every call a deadline, retry only calls that are safe to repeat, and send
the same idempotency key with each retry of a payment.** The key is the part
that saves you, because a call can fail and still have charged the customer. We
saw this in our test: a payment service took three seconds, the caller gave up
after two and got an error, and the charge was saved anyway. Trying again
without a key charged a second time. With a key it didn't.

| What we sent to the slow payment service | Answer to the caller | Charges saved |
| ---------------------------------------- | -------------------- | ------------- |
| Two tries, no key                        | 504 both times       | 2             |
| Two tries, same `Idempotency-Key`        | 504 both times       | 1             |

## Three settings, in this order

### 1. A deadline

Without one, a slow service makes its callers slow, and soon nothing answers. A
deadline should be a little longer than a slow but healthy answer. If 99 out of
100 answers arrive in 800 ms, two seconds is a good start.

On Gregale (we make it) you can set it in the Compose file, next to
`depends_on`:

```yaml
services:
  shop:
    build: ./shop
    ports: ['8080:8080']
    depends_on: [payments]
    x-gregale-service-reliability:
      payments:
        timeout_ms: 2000
        max_attempts: 2
        min_remaining_ms: 500
        retry_budget_percent: 20
  payments:
    build: ./payments
    expose: ['8080']
```

The shop calls `http://payments:8080`. After two seconds it gets a `504`, no
matter what the payment service is doing. In our run the answer came after 2,002
to 2,004 ms. Your code needs no timer of its own for this.

If the payment service can go to sleep, leave room for it to wake up.

### 2. A small number of retries

`max_attempts: 2` means one retry. Two rules keep retries from making things
worse:

- **`retry_budget_percent: 20`** allows retries for at most 20% of the calls. If
  a service is really down, sending it twice the traffic doesn't help.
- **`min_remaining_ms: 500`** skips a retry when there isn't enough time left
  for it.

Know what this layer does **not** retry. Gregale repeats a call only when the
instance it was sent to has gone away, and only for methods such as `GET`. A
`POST` is never repeated unless you allow it. We also stopped the payment
process in the middle of our test. The next call got a `502` within 20 ms, for
`GET` and for `POST`, and wasn't repeated. A moment later a new process
answered. So your code still has to handle a `502`.

### 3. A key for anything that changes data

Make the key from the thing you're paying for, not from the attempt. Then every
retry has the same one:

```js
export async function charge(order) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('http://payments:8080/charge', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'idempotency-key': `order-${order.id}`,
      },
      body: JSON.stringify({ order: order.id, cents: order.cents }),
    }).catch(() => null);
    if (res?.ok) return res.json();
    const again = !res || [429, 502, 503, 504].includes(res.status);
    if (!again || attempt === 3) {
      throw new Error(`charge failed: ${res?.status ?? 'no answer'}`);
    }
    await new Promise((r) => setTimeout(r, 200 * 2 ** attempt * Math.random()));
  }
}
```

It stops at once on a `400`, because a wrong request stays wrong. It waits a
random time between tries, so a hundred callers don't all come back at the same
moment.

The payment service has to do its part. It saves the key in the same database
transaction as the charge, and returns the first result when the key comes back.
[The idempotency key guide](/articles/api-idempotency-key) has the table and the
SQL.

If the payment service calls Stripe, pass a key on to Stripe as well. Stripe
keeps keys for at least 24 hours, so don't rely on it for a retry next week.

## The worst case: it worked, but nobody heard

We let the payment service save the charge and then cut the connection before
answering. The shop got a `502`. The charge was there.

This is why "retry only if it failed" is not a rule you can follow. The caller
can't tell "it never arrived" from "it worked and the answer got lost". The only
safe way out is to make the second call harmless.

If all three tries fail, don't tell the customer that the payment failed. Say
that you're checking. Save the order as `payment_unknown` and ask the payment
service later what happened with that key.

## Put the numbers together

Deadlines add up from the outside in. The outer one has to be longer than
everything inside it:

| Layer                           | Deadline  |
| ------------------------------- | --------- |
| Browser waits for the shop      | 10 s      |
| Shop tries the payment 3 times  | about 8 s |
| One call to the payment service | 2 s       |
| Payment service calls Stripe    | 1.5 s     |

If the inner deadline is longer than the outer one, the inside keeps working for
someone who has already left.

## What we tested

On December 23, 2026 we ran two small Node.js 24 services on production, with
the Compose settings above. The payment service could be slow, crash, or cut the
connection when we asked it to. The numbers and errors in this article come from
that run. We tested the `charge` function on a laptop against a stand-in service
that failed in five different ways. In every case one charge was saved.

We couldn't cause the one failure that Gregale does retry, a machine that goes
away during a call, so we haven't seen that retry ourselves. No real payment
provider was involved.

## How the options compare

| Option                 | Where the rules live             | Good to know                                          |
| ---------------------- | -------------------------------- | ----------------------------------------------------- |
| Gregale service calls  | The Compose file                 | Doesn't repeat a `POST` unless you allow it           |
| Istio                  | Rules in your Kubernetes cluster | Retries twice by default; no HTTP timeout by default  |
| A library in your code | Each service                     | Works on any host; every language needs its own setup |
| A queue in between     | The queue                        | Best when the customer doesn't have to wait           |

Checked on December 23, 2026.

**Choose Istio when** you already run Kubernetes and want one set of rules for
many teams. Check its default retries before you put a payment behind it.
**Choose a queue when** the answer can come later, like for a refund.

## Check it yourself

1. Add a three-second wait to your payment service in a test setup.
2. Call it with a two-second deadline. You get an error.
3. Look in the database. The charge is there.
4. Send the same call with the same key. There must still be one charge.
5. Do it again with two calls at the same moment.

## Sources

Gregale facts come from the run above and
[the guide to deadlines and retries](/docs/internal-services-deadlines-retries).
Others, checked December 23, 2026:
[Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests),
[AWS Builders' Library on retries](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/),
[Istio traffic management](https://istio.io/latest/docs/concepts/traffic-management/).

## Related

- [How to build an idempotency key](/articles/api-idempotency-key)
- [Let only one service call your internal API](/articles/let-only-one-service-call-internal-api)
- [Test your app when a dependency fails](/articles/test-app-when-dependency-fails)
- [Call one serverless function from another](/articles/call-one-serverless-function-from-another)
