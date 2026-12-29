**You can write a durable workflow in a Node.js app as one `async` function:
each `await wf.step(...)` is retried and its result recorded, `await
wf.sleep(...)` waits for minutes or days, and `await wf.waitForEvent(...)`
waits for a person or another system. `serveWorkflows` returns a standard
Fetch handler, so it mounts in Hono, Express, Bun or a plain `node:http`
server. On Gregale the workflow runs inside your own app, which scales to zero
between calls, so there is no BullMQ worker, Redis or separate workflow
service to run.** We deployed the Hono app below on December 6, 2026, ran it,
and tested the same workflow locally with `node --test`.

## Install the SDK

```bash
npm install @gregale/sdk-node hono @hono/node-server
```

The SDK needs Node 22.10 or newer. See [Install the SDKs](/docs/sdks).

## The workflow

A trial follow-up: send a welcome email, wait, look at usage, nudge the user
if they haven't started, then wait for sales to extend the trial.

```js
// workflows.js
import { defineWorkflow } from '@gregale/sdk-node/workflows';
import { db, mail } from './services.js';

export const trialFollowup = defineWorkflow('trial_followup', async (user, wf) => {
  await wf.step('welcome_email', ({ idempotencyKey }) =>
    mail.send(user.email, 'welcome', idempotencyKey)
  );

  await wf.sleep('trial_reminder', user.remindAfter ?? '3d');

  const [usage, seats] = await Promise.all([
    wf.step('load_usage', () => db.usage(user)),
    wf.step('load_seats', () => db.seats(user)),
  ]);
  if (usage.projects > 0)
    return { outcome: 'active', projects: usage.projects, seats: seats.count };

  await wf.step('nudge_email', ({ idempotencyKey }) =>
    mail.send(user.email, 'nudge', idempotencyKey)
  );

  const extension = await wf.waitForEvent('extension', {
    event: 'trial_extended',
    timeout: user.replyWindow ?? '7d',
  });
  return extension ? { outcome: 'extended', days: extension.days } : { outcome: 'expired' };
});
```

`mail` and `db` stand for your own modules. What each call does:

- **`wf.step(name, fn)`** runs `fn` and records its JSON result. A thrown
  error is retried, 3 attempts with exponential back-off by default; pass
  `{ retry: { maxAttempts: 5, backoff: 'exponential' } }` to change it, or
  throw `NonRetryableError` to fail at once.
- **`Promise.all`** over two steps runs them in parallel in one call.
- **`wf.sleep`** ends the call and parks the run. Nothing in your app waits.
- **`wf.waitForEvent`** resolves with the event's payload, or `null` after the
  timeout. An event that arrives before the wait starts is kept for it.
- **`idempotencyKey`** is `workflow/<run-id>/<step>` on every attempt. Pass it
  to APIs that deduplicate, because a step can run more than once.

## Serve it from Hono

```js
// server.js
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { serveWorkflows } from '@gregale/sdk-node/workflows';
import { trialFollowup } from './workflows.js';

const app = new Hono();
const workflows = serveWorkflows([trialFollowup]);

// Gregale calls POST /trial_followup to start and resume each run.
app.post('/trial_followup', (c) => workflows(c.req.raw));
app.get('/', (c) => c.json({ ok: true }));

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 8080) });
```

`serveWorkflows` refuses calls without Gregale's internal workflow headers
with a 403, and Gregale strips those headers from public requests, so nobody
can drive the workflow through your public URL.

## Or from Express

Wrap the handler with `toNodeListener` and **mount it before
`express.json()`**:

```js
import express from 'express';
import { serveWorkflows, toNodeListener } from '@gregale/sdk-node/workflows';
import { trialFollowup } from './workflows.js';

const app = express();
app.post('/trial_followup', toNodeListener(serveWorkflows([trialFollowup])));
app.use(express.json()); // after the workflow route
```

The listener reads the raw request body itself. When we put
`express.json()` first, the body parser had already consumed the body and the
workflow call hung until our 3-second client timeout. With the route first,
the same call answered 200.

## Declare it and deploy

```yaml
# gregale.yaml
workflows:
  - name: trial_followup
    trigger:
      type: manual
    code:
      run: trial_followup # Gregale calls POST /trial_followup
      timeout: 60s
```

Add `"start": "node server.js"` to `package.json`, then:

```bash
gregale deploy --name trial-app
gregale workflow run trial_followup --app trial-app \
  --input '{"id":"u_101","email":"ada@example.com","projects":0}'
gregale workflow events RUN_ID trial_extended --payload '{"days":14}'
gregale workflow steps RUN_ID
```

A run can also start from a [schedule](/articles/stored-workflow-recovery-missed-schedules#stop-a-slow-run-from-overlapping-the-next-one)
or an event trigger instead of `manual`.

## Tested on Gregale, December 6, 2026

The deploy detected Hono on Node 22 and ran `npm run start`. We started a run
with `"remindAfter": "1m"`. `gregale workflow steps`:

```text
STEP NAME             STATUS           ATTEMPT   CREATED AT
welcome_email         succeeded        1         2026-12-06T15:17:08Z
trial_reminder        succeeded        0         2026-12-06T15:17:08Z
load_seats            succeeded        1         2026-12-06T15:18:14Z
load_usage            succeeded        1         2026-12-06T15:18:14Z
nudge_email           succeeded        1         2026-12-06T15:18:14Z
extension             awaiting_event   0         2026-12-06T15:18:14Z
```

- The welcome email went out at 15:17:08. The run then slept for a minute,
  and Gregale called the app again at 15:18:09.
- That first call after the sleep got a 503 from the platform after the app
  had already run it, so Gregale called again at 15:18:14. `load_usage` and
  `load_seats` ran twice, once per call; the recorded results came from the
  second. That is at-least-once delivery, and the reason to pass
  `idempotencyKey` to anything with side effects.
- We sent `trial_extended` at 15:18:52. The run finished a second later with
  `{"days":14,"outcome":"extended"}`. The welcome email was logged once.

## Test it locally

`runWorkflowLocally` runs the workflow in-process: sleeps finish at once and
waits take the events you pass, or time out.

```js
// workflows.test.js
import assert from 'node:assert/strict';
import test from 'node:test';
import { runWorkflowLocally } from '@gregale/sdk-node/workflows';
import { trialFollowup } from './workflows.js';

test('an inactive trial user who gets an extension', async () => {
  const run = await runWorkflowLocally(
    trialFollowup,
    { id: 'u_1', email: 'ada@example.com', projects: 0 },
    {
      events: { trial_extended: [{ days: 14 }] },
    }
  );
  assert.equal(run.status, 'succeeded');
  assert.deepEqual(run.output, { outcome: 'extended', days: 14 });
});
```

`node --test` passed it in 14 ms.

## Rules that keep replay correct

Gregale calls the function again from the top each time the run resumes, and
recorded steps return their saved results. So outside steps:

- Don't read `Date.now()`, `Math.random()`, environment variables or the
  network. Do it inside a step, so the value is recorded.
- Don't `await` anything except `wf.step`, `wf.sleep`, `wf.waitForEvent` and
  `Promise.all` over them.
- Make the same choices on every replay. A run that replays into a different
  operation stops as `dead` with a `nondeterministic workflow` error instead
  of returning the wrong result.

A deploy doesn't break runs in flight: each run stays on the deployment that
started it. See
[Change workflow code safely while runs are in flight](/articles/change-workflow-code-while-runs-in-flight).

A step or wait inside a loop can reuse its name: Gregale records `check`,
`check#2`, `check#3`, as in [polling an API until a job is
done](/articles/poll-api-until-job-done-workflow).

## Moving a BullMQ flow over

A flow with a parent and children becomes one function. The children turn into
`Promise.all` over steps, `getChildrenValues()` becomes the array it returns,
`attempts` and `backoff` move to the step, and a job with a `delay` becomes a
sleep:

```js
export const orderReceipt = defineWorkflow('order_receipt', async (order, wf) => {
  const data = await wf.step('fetch_order', () => shop.fetchOrder(order), {
    retry: { maxAttempts: 5, backoff: 'exponential' },
  });
  const [receipt, crmRecord] = await Promise.all([
    wf.step('render_receipt', () => shop.renderReceipt(data)),
    wf.step('update_crm', ({ idempotencyKey }) => crm.update(data, idempotencyKey)),
  ]);
  await wf.step('email_receipt', ({ idempotencyKey }) =>
    mail.send(order.email, 'receipt', idempotencyKey)
  );
  await wf.sleep('review_delay', '3d');
  await wf.step('review_request', ({ idempotencyKey }) =>
    mail.send(order.email, 'review', idempotencyKey)
  );
  return { receipt: receipt.url, crm: crmRecord.id };
});
```

We ran this port with Hono on Gregale on December 6, 2026, with a one-minute
delay. The shop API answered 503 twice and the step succeeded on its third
attempt. Start new jobs as runs, let the old queue drain, then remove the
workers and Redis.

## Compared with BullMQ, Inngest and Vercel Workflow

- **BullMQ** gives you queues and delayed jobs on Redis. A flow with several
  waits becomes a chain of jobs that pass state along, and you run Redis and a
  worker process.
- **Inngest** and **Trigger.dev** are separate workflow services that call or
  run your code; see
  [Trigger.dev and Inngest alternatives](/articles/trigger-dev-alternatives).
- **Vercel Workflow** and **Cloudflare Workflows** run the workflow on their
  own platform; see
  [Vercel Workflow and Cloudflare Workflows alternatives](/articles/vercel-workflow-cloudflare-workflows-alternatives).

On Gregale the workflow lives in the app you already deploy, and the app is
billed only for the seconds it is awake. Workflows are on Hobby ($10 a
month) and above. See [a workflow that survived a
crash](/features/durable-workflows) for the plan limits and a test in
production.

## Sources

Gregale: [code-first workflows](/docs/code-workflows),
[install the SDKs](/docs/sdks), [deploy Express](/docs/deploy-express),
[plans](/docs/plans).
