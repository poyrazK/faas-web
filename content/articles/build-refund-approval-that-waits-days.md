**A refund approval is short code with a very long pause in the middle: ask a manager,
wait up to a week, then pay the money back once.** We built it on Gregale (we run it) as
one workflow in about 25 lines. While two requests waited, the app slept and we put a
new version online. Both continued correctly. One detail matters more than all the
others: **give the payment call a key, because it can run twice.** In our tests it did.

| Case                        | What should happen            | What we saw                 |
| --------------------------- | ----------------------------- | --------------------------- |
| Small refund, $20           | Pay at once, ask nobody       | Paid at once                |
| Large refund, approved      | Wait, then pay once           | Two calls with the same key |
| New version during the wait | Continue with the old version | It did                      |
| Two managers answer         | The first answer counts       | The second one was ignored  |
| Nobody answers              | Tell someone, pay nothing     | It ended as "expired"       |

Workflows on Gregale are a preview feature, from the Hobby plan ($10 a month).

This page builds the whole thing. If you only want the waiting step, read
[how to add an approval to a workflow](/articles/workflow-human-approval-step).

## The workflow

```js
import { defineWorkflow, serveWorkflows, toNodeListener } from '@gregale/sdk-node/workflows';

const refund = defineWorkflow('refund', async (request, wf) => {
  if (request.cents > 5000) {
    await wf.step('ask', () =>
      tellSlack(`Refund $${request.cents / 100} for order ${request.order}? ${request.reason}`)
    );
    const answer = await wf.waitForEvent('decision', { event: 'decision', timeout: '7d' });
    if (!answer) {
      await wf.step('escalate', () =>
        tellSlack(`Nobody answered the refund for order ${request.order} in 7 days.`)
      );
      return { order: request.order, outcome: 'expired' };
    }
    if (!answer.approved) return { order: request.order, outcome: 'refused', by: answer.by };
  }

  await wf.step('refund', ({ idempotencyKey }) => payBack(request, idempotencyKey));
  await wf.step('tell_customer', () => tellCustomer(request.order));
  return { order: request.order, outcome: 'refunded' };
});
```

It reads like a normal function. The difference is that each `step` is saved when it is
done, and `waitForEvent` lets the app go to sleep. A wait can last 30 days on Hobby, 90
on Pro and a year on Scale.

Three rules keep it correct:

- Do everything that touches the outside world inside a `step`.
- Don't use the current time or random numbers between steps. The code runs again from
  the top after each pause, and it must take the same path.
- Check the order again before you pay. A week is long, and it may have changed.

## Start it and answer it

For a test, use the command line:

```bash
gregale workflow run refund --app my-refunds \
  --input '{"order":"1002","cents":24000,"reason":"Broken on arrival"}'
gregale workflow events RUN_ID decision --payload '{"approved":true,"by":"Dana"}'
```

In a real product, a button in Slack or on your admin page calls your own backend. Your
backend checks who clicked, and then sends the answer to
`POST /v1/workflows/runs/RUN_ID/events` with your API key.

Two checks belong in your backend and not in the workflow. The person must be allowed to
approve, and nobody should approve their own request.

## Why the payment needs a key

A program can't know what happened when the connection breaks after "pay" and before "OK".
So an engine that tries again after a failure will, now and then, repeat a step that had
already worked.

In our tests this wasn't rare at all. When the refund came right after a wait, the payment
address got the call twice, about five seconds apart, **two times out of two**. The step
list showed only one attempt. Without a wait, the call came once. That is a bug on our
side, and we have to fix it. But even then a step can repeat after a failure, so your code
must be ready.

Both calls carried the same key, and that is what saves you:

```js
async function payBack(request, key) {
  const reply = await fetch('https://api.stripe.com/v1/refunds', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${process.env.STRIPE_KEY}`,
      'idempotency-key': key, // the same on every try of this step
    },
    body: new URLSearchParams({
      payment_intent: request.payment,
      amount: String(request.cents),
    }),
  });
  if (!reply.ok) throw new Error(`Stripe answered ${reply.status}`);
}
```

Stripe keeps the result for a key for at least 24 hours and gives the same answer again,
without a second refund. If your payment provider has no such keys, save the refund in
your own table with a unique order number before you call it.

**A retry days later needs one more check.** The refund step only starts after the answer,
so a week of waiting doesn't use up those 24 hours. But if you retry a failed step by hand
two days later, it sends a key that Stripe may have removed, and Stripe then treats the
call as a new refund. So save the refund's ID when the call works. Before a late retry,
[list the refunds](https://docs.stripe.com/api/refunds/list) of that payment, and stop if
this one is already there. A reader pointed this out on December 30, 2026.

The same is true for messages. Our customer message has no key, so a customer may get it
twice. For a message that is fine.

## What we tested

We ran this in production on December 22, 2026. The payment service and Slack were
stand-ins that we wrote for the test, so no money moved. We also didn't run the Stripe
code above against Stripe.

- **$20:** refunded at once, one call.
- **$240 and $99:** waited while the app slept. We put a new version online in the
  meantime, and both ended on the version on which they had started.
- **Dana approved, then Sam refused:** the refund was paid. Sam's answer was accepted
  without an error but had no effect. Show the result on your page, or Sam will think
  they stopped the refund.
- **No answer:** we set the limit to 60 seconds. The run sent "Nobody answered" and ended
  as `expired`.

We didn't wait for days. The longest wait in this test was a few minutes.

## How the options compare

| Option                       | The wait                 | Good to know                           |
| ---------------------------- | ------------------------ | -------------------------------------- |
| Gregale workflows            | Up to 30, 90 or 365 days | Preview; the app sleeps while it waits |
| Temporal                     | You choose               | More to learn; you run the workers     |
| AWS Step Functions, Standard | Up to one year           | You describe the steps in JSON         |
| A table and a daily job      | You choose               | Simple, and you write every state      |

Checked on December 22, 2026.

**Use the table and the job** if you have one kind of approval and few of them. A
`status` column, a unique order number and one query a day are easy to understand.
**Use Temporal** if your company has many long processes and people who look after them.

## Check it yourself

1. Approve one request, then send a second answer. Money must move once.
2. Put a new version online while a request waits, and then approve it.
3. Set the limit to one minute and don't answer.
4. Look in your payment provider's log for two calls with the same key.

## Sources

Gregale facts come from the runs above and [code workflows](/docs/code-workflows). Others,
checked December 22, 2026:
[Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests),
[Temporal limits](https://docs.temporal.io/workflow-execution/limits),
[Step Functions workflow types](https://docs.aws.amazon.com/step-functions/latest/dg/choosing-workflow-type.html).

## Related

- [Add a human approval to a workflow](/articles/workflow-human-approval-step)
- [Idempotency keys in an API](/articles/api-idempotency-key)
- [Build an admin tool for your support team](/articles/build-internal-admin-tool-postgres-api)
