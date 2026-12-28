**If you deploy on Gregale, you can write a process that waits for days as one normal
function, and you don't run Temporal or anything else next to your app.** Gregale saves
each finished step. If a step fails, it is tried again. If the process has to wait, your
app can sleep, and it continues at the same line when the time is up or an answer arrives.
[Durable workflows](/features/durable-webhooks-and-workflows) are in beta from the Hobby
plan ($10 a month).

We ran this in a small test shop on December 26, 2026: charge the customer, wait for the
delivery, and refund the money if the parcel is lost and a person agrees.

| What we did                                    | What happened                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| Made the first payment try fail                | It was tried again a second later, with the same key             |
| Let the process wait for the delivery          | The app went to sleep. It was started again when the time was up |
| Let it wait for a person to approve the refund | It waited almost five minutes, with nothing to keep open         |
| Sent the approval                              | The refund ran within a second, and the process finished         |

The waits were minutes in our test. In a real shop they are days, and the code is the same.

## The whole process in one function

```js
import express from 'express';
import { defineWorkflow, serveWorkflows, toNodeListener } from '@gregale/sdk-node/workflows';

const orderFollowup = defineWorkflow('order_followup', async (order, wf) => {
  const charge = await wf.step('charge', ({ idempotencyKey }) =>
    payments.charge(order.id, { idempotencyKey })
  );

  await wf.sleep('wait_for_delivery', '3d');

  const delivery = await wf.step('check_delivery', () => shipping.status(order.id));
  if (delivery.state === 'delivered') return { outcome: 'delivered' };

  const answer = await wf.waitForEvent('refund_approval', { event: 'approved', timeout: '7d' });
  if (!answer) return { outcome: 'nobody answered' };

  await wf.step('refund', ({ idempotencyKey }) => payments.refund(charge.id, { idempotencyKey }));
  return { outcome: 'refunded' };
});

const app = express();
const workflows = toNodeListener(serveWorkflows([orderFollowup]));
app.post('/order_followup', (req, res) => workflows(req, res));
app.listen(process.env.PORT ?? 8080);
```

Then tell Gregale about it in `gregale.yaml`:

```yaml
workflows:
  - name: order_followup
    trigger:
      type: manual
    code:
      run: order_followup
      timeout: 30s
      retry:
        max_attempts: 3
        backoff: exponential
```

You can write the same thing in Python or Go. [The SDK page](/docs/sdks) shows how to
install each one.

When the support team says yes, this continues the process:

```bash
gregale workflow events RUN_ID approved --payload '{"by":"mia"}'
```

Your admin page can do the same through the API.

## Two rules that save you from trouble

**Pass the key to your payment provider.** A step runs at least once, and sometimes twice.
We saw it: when the app woke up after a wait, the delivery check ran two times, six seconds
apart. For a check that is harmless. For a payment it is not, so Gregale gives every step a
key that stays the same on each try. Send it along, and Stripe or your own database can
ignore the second one.

**Put everything that can change inside a step.** After a wait, your function runs again
from the top, and finished steps return their saved results. The current time, a random
number or a database read outside a step would be different the second time. For the same
reason, don't rename or reorder steps while old runs are still waiting.

## How long, how many, how big

| What                                    | Limit                                     |
| --------------------------------------- | ----------------------------------------- |
| Longest wait                            | 30 days on Hobby, 90 on Pro, 365 on Scale |
| Steps, waits and calls in one run       | 1,000                                     |
| Saved results in one run                | 1.5 MiB                                   |
| Result of one step, or of the whole run | 960 KiB                                   |

Keep big files in [object storage](/docs/object-storage) and pass only their names between
steps.

You can test a workflow on your laptop with `runWorkflowLocally`. It skips the waits and
takes test events, so a seven-day process finishes at once.

## Compared with other tools

| Tool                     | What you run                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| **Gregale**              | Only your app. Workflows live inside it, next to its database. In beta                         |
| **Temporal**             | Your own workers, plus Temporal's server or Temporal Cloud                                     |
| **Inngest**              | Your app, somewhere else. Inngest is a separate service that calls it                          |
| **Render**               | Workflows in TypeScript and Python, in beta. Each try can run for up to 24 hours               |
| **Cloudflare Workflows** | Your code in the Workers environment                                                           |
| **Vercel**               | Workflows in JavaScript and TypeScript, with Python in beta. You pay for saved events and data |

Checked against each vendor's public documentation on December 25 and 26, 2026:
[Temporal](https://docs.temporal.io/temporal), [Inngest](https://www.inngest.com/pricing),
[Render](https://render.com/docs/workflows),
[Cloudflare](https://developers.cloudflare.com/workflows/),
[Vercel](https://vercel.com/docs/workflows). For prices, see
[what a three-day sleep costs](/articles/workflow-sleep-days-without-idle-server#what-1000-sleeping-runs-cost) on ten of
them.

**Choose Temporal instead** if one run needs more than 1,000 steps, if your workflows run
in several clouds, or if you can't use a beta feature for this. It is older, and it does
more.

[Code-first workflows](/docs/code-workflows) has every option, and
[stored workflows](/docs/stored-workflows) is the other way: steps written in a file instead
of code. Workflows have no price of their own. You pay for the seconds your app is awake,
as [on every plan](/pricing).
