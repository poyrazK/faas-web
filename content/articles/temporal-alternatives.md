**The closest managed alternatives to Temporal Cloud are Inngest, Trigger.dev,
Hatchet Cloud, Restate Cloud, Cloudflare Workflows, AWS Lambda durable functions
and Gregale (we make it). If you want open source that you can run yourself,
look at Hatchet, DBOS and Conductor. Choose by who runs your code: with Temporal
Cloud you still run the Workers. Trigger.dev, Cloudflare, AWS and Gregale run
the code for you.** If you already use Temporal's queries, updates or child
workflows, staying is usually less work than moving.

## Temporal Cloud alternatives at a glance

Checked on each vendor's own pages on December 24, 2026, and the team limits below on January 1, 2027:

| Engine                       | Who runs your code                             | What it bills                                                     | Longest sleep or wait                           | Languages                                          |
| ---------------------------- | ---------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------- |
| Temporal Cloud               | You (Workers), or Serverless Workers (preview) | Actions, from $50 per million, plus storage and support           | Not stated on the pricing pages                 | Go, Java, Python, TypeScript, .NET, Ruby, PHP      |
| Inngest                      | You: it calls your app over HTTP               | Each run and each step; Pro is $99 a month with 1 million         | Run lifetime 30 days Free, 90 Pro, 366 Business | TypeScript, Python, Go, Kotlin                     |
| Trigger.dev                  | Trigger.dev                                    | Compute seconds plus $0.000025 per run; waits over 5 s are free   | No maximum run duration                         | TypeScript                                         |
| Hatchet                      | You (workers)                                  | 1 million runs a month included, then $30 per million             | Not stated                                      | Python, TypeScript, Go, Ruby                       |
| Restate                      | You (services)                                 | Durable actions; 100,000 a month included                         | Not stated                                      | Not stated on the pricing page                     |
| DBOS                         | You: a library in your app, on your Postgres   | The library is free; Pro is $99 a month for 1 million checkpoints | Not stated                                      | Python, TypeScript, Go, Rust, Java                 |
| Cloudflare Workflows         | Cloudflare Workers                             | Steps, CPU time and storage; Workers Paid starts at $5 a month    | 365 days                                        | TypeScript, Python                                 |
| AWS Lambda durable functions | AWS Lambda                                     | $8 per million operations, plus data and Lambda compute           | Executions run up to one year                   | JavaScript, TypeScript, Python, Java, Go, Rust, C# |
| Upstash Workflow             | You: it calls your app over HTTP               | $1 per 100,000 steps                                              | 1 year on pay as you go                         | Not stated on the pricing page                     |
| Vercel Workflows             | Vercel                                         | $0.02 per 1,000 events on Pro, plus data and compute              | Not stated on the pricing page                  | Not stated on the pricing page                     |
| Gregale                      | Gregale: it runs inside your app               | Seconds your app is awake; no per-step fee                        | 30 days Hobby, 90 Pro, 365 Scale                | Node, Python, Go                                   |

## What the same workload costs

The workload is an online order: start the run, reserve stock, charge the card,
wait for the warehouse to say "packed", send the receipt. That is one start,
three steps and one wait. We applied each vendor's published price to it:

| Engine                   | 10,000 orders a month                                | 100,000 orders a month                               | You also pay for                         |
| ------------------------ | ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------- |
| Temporal Cloud Developer | $0: 50,000 Actions fit the $5 monthly credits        | $20: $27.50 with support, minus credits              | Your Workers, storage                    |
| Inngest                  | $0: 40,000 to 50,000 executions, at the Free limit   | $99 (Pro)                                            | Hosting your app                         |
| Trigger.dev              | $0.93                                                | $9.26                                                | Nothing: compute is counted here         |
| Hatchet Cloud            | $0                                                   | $0: under 1 million runs and 1 million events        | Your workers                             |
| DBOS                     | $0 for the library, $99 with DBOS Pro                | $0 for the library, $99 with DBOS Pro                | Your app and Postgres                    |
| Cloudflare Workflows     | $5                                                   | $5: 400,000 of the 500,000 steps included            | CPU time and storage over the allowance  |
| AWS Lambda durable       | $0.40                                                | $4                                                   | Lambda compute, data written and kept    |
| Upstash Workflow         | $0.40                                                | $4                                                   | Hosting your app                         |
| Vercel Workflows         | $2.80                                                | $28                                                  | Pro seat, compute, data                  |
| Gregale                  | $10 (Hobby) if orders wait hours; $30 (Pro) for days | $30 (Pro) if orders wait hours; $99 (Scale) for days | Nothing else inside the plan's allowance |

Three things to know before you use these numbers:

- **The engine is rarely the big cost.** With Temporal Cloud, Inngest, Hatchet,
  DBOS and Upstash you also host the code. Add that bill before you compare.
- **Gregale's price depends on how many runs wait at once,** not on steps. An
  app can hold 100 waiting runs on Hobby, 1,000 on Pro and 10,000 on Scale. At
  10,000 orders a month, a three-day wait means about 990 orders waiting at any
  moment. That is right at the Pro limit, so leave yourself room.
- **More steps change the order.** At 30 steps per run, per-step prices grow
  about six times. Trigger.dev and Gregale bill time, so they grow only if the
  run takes longer.

Trigger.dev is counted at 2 seconds of its default small-1x machine per run,
before plan credits.
Lambda is counted at 5 operations per order, Upstash and Cloudflare at 4 steps,
Vercel at 14 events. Restate is missing because we could not read its paid plan
prices on its page. If you are thinking of running Temporal yourself, we
measured [what self-hosting Temporal costs](/articles/temporal-self-hosted-cost).

### Does a team of five pay more?

On Temporal Cloud, no. Its price list has no charge per user, and roles, SAML sign-in and audit logs are
part of the base plan. Elsewhere, check the seats first:

- **DBOS Pro holds 2 people.** Five need Teams, $499 a month with 10 seats. That is for the hosted
  service: the open-source library has no seats at all.
- **Inngest and Trigger.dev hold 5 on their free plans.** The sixth person means $99 a month on Inngest
  or $50 on Trigger.dev, and both keep roles for Enterprise.
- **Hatchet Cloud holds 50** once you add a card, with roles and single sign-on, and 3 before that.
- **Gregale has the team in the plan:** 10 people on Hobby, 50 on Pro and 200 on Scale.

The larger sum is the second bill. At 100,000 orders a month, Temporal Cloud is $20, and your Workers still need a
host. For five people, a Render Pro workspace with one $7 instance adds $32, which makes $52 before a
database. Gregale is $30 on Pro for the app, its workflows and a database that is awake up to about 10 hours a
day, as long as orders wait for hours and not for days. Orders that arrive around the clock keep the database
busy, and then it is Scale, at $99.

## Which Temporal alternatives are open source?

"Open source" is used loosely here. Two well-known engines have licenses with
limits on use. This matters if you want to offer the engine as a service:

| Engine             | License of the server or library        | Can you run it yourself? |
| ------------------ | --------------------------------------- | ------------------------ |
| Temporal           | MIT                                     | Yes                      |
| Hatchet            | MIT                                     | Yes, on Postgres         |
| DBOS Transact      | MIT                                     | Yes, it is a library     |
| Conductor          | Apache 2.0                              | Yes                      |
| Trigger.dev        | Apache 2.0                              | Yes                      |
| Inngest            | SSPL, then Apache 2.0 after three years | Yes, within the SSPL     |
| Restate            | Business Source License 1.1             | Yes, with a use limit    |
| Cloudflare, Lambda | Closed service                          | No                       |
| Gregale            | Closed service                          | No                       |

If you need an OSI-approved license, that leaves Temporal, Hatchet, DBOS,
Conductor and Trigger.dev.

## Which one fits a small team without infrastructure engineers?

Pick an engine that also runs your code, so nobody has to keep a worker fleet
healthy:

- **TypeScript jobs, no app of your own to host:** Trigger.dev.
- **You already deploy to Cloudflare or AWS:** Cloudflare Workflows or Lambda
  durable functions.
- **You have an API in Node, Python or Go and want its workflows in the same
  app:** Gregale. You deploy once, and the app sleeps between steps.
- **Your app must stay on its current host:** Inngest or Upstash Workflow call
  it over HTTP, so there is no worker process.

## Which one fits AI workflows?

An agent run has many short model calls, long waits for people, and tools that
must not run twice. Check three numbers before you choose: the price per step,
the longest wait, and the size limit on saved results.

- **Per-step pricing adds up fast.** An agent loop with 40 tool calls is over 40
  billed units per run on Temporal, Inngest, Upstash and Lambda.
- **Large results belong in a file store.** Temporal stops a run at 51,200
  events or 50 MB of history. A Gregale run can record 1,000 operations and
  1.5 MiB, so save long transcripts elsewhere and keep only the key.
- **Waiting for a person should cost nothing.** All the managed engines in the
  first table can wait without billing compute for the wait.

On Gregale, [agent workflows](/docs/code-workflows-agents) record each model
call and tool call as a step, and [an approval step](/articles/workflow-human-approval-step#approvals-inside-an-ai-agent)
can wait for days.

## Is there something more reliable than Temporal?

We would not choose on that. Temporal is mature, and Temporal Cloud publishes a
99.9% SLA, or 99.99% with its high availability option. Most lost or doubled
work comes from the steps, not the engine. An engine
retries a step when it can't tell whether the step finished, so a payment call
needs an idempotency key on any of them. Our crash test below shows why.

## What moving from Temporal to Gregale looks like

| Temporal                      | Gregale                                                       |
| ----------------------------- | ------------------------------------------------------------- |
| Workflow function             | `defineWorkflow('order', async (input, wf) => …)`             |
| Activity and its retry policy | `wf.step(name, fn, { retry })`                                |
| Timer                         | `wf.sleep(name, '3d')`                                        |
| Signal                        | `wf.waitForEvent(name, { event, timeout })`                   |
| Worker and task queue         | None: the platform calls your app when a run has work         |
| Worker Versioning             | Built in: a run stays on the deployment that started it       |
| Query, update                 | No equivalent. Save status in your database and read it there |
| Child workflow                | No direct equivalent. `wf.call` runs a function and waits     |

This is the whole order workflow in Node. The SDK is on npm as
`@gregale/sdk-node`:

```js
import http from 'node:http';
import { defineWorkflow, serveWorkflows, toNodeListener } from '@gregale/sdk-node/workflows';

const order = defineWorkflow('order', async (input, wf) => {
  await wf.step('reserve_stock', () => reserveStock(input.id));
  await wf.step('charge_card', ({ idempotencyKey }) => chargeCard(input.id, idempotencyKey));

  const packed = await wf.waitForEvent('packed', { event: 'packed', timeout: '3d' });
  if (!packed) return { outcome: 'expired' };

  await wf.step('send_receipt', () => sendReceipt(input.id));
  return { outcome: 'shipped' };
});

const workflows = toNodeListener(serveWorkflows([order]));
http
  .createServer((req, res) => {
    if (req.url === '/order') return workflows(req, res);
    res.end('ok');
  })
  .listen(process.env.PORT ?? 8080);
```

```yaml
# gregale.yaml
workflows:
  - name: order
    trigger:
      type: manual
    code:
      run: order
      timeout: 60s
```

```bash
gregale deploy --name orders
gregale workflow run order --app orders --input '{"id":"o-1"}'
gregale workflow events RUN_ID packed --payload '{"by":"warehouse"}'
```

Code-first workflows are a preview feature on Hobby and higher.

## What we tested on December 24, 2026

We deployed this workflow to Gregale in production, on a 256 MB app, with fake
stock, payment and receipt steps that only write a log line.

- **100 orders in 8 seconds:** the last one finished 25 seconds after the first
  one started. That includes the time to send 100 "packed" events. One running
  copy of the app did all the work, and every step succeeded on its first
  attempt.
- **A crash in the payment step:** we made the process exit in the middle of
  `charge_card`, three times in a row. The run finished by itself. The payment
  code ran five times in total: three crashes, one attempt whose answer was lost
  on the way back, and the one that was recorded. All five had the same
  idempotency key, so a real payment provider would have charged once.
- **Crashes touch other runs too:** a second order in the same process had its
  `reserve_stock` step run twice, because the crash came before its result was
  saved. Treat every step as "at least once".
- **A new version while orders wait:** we deployed version 2 while three orders
  were waiting. When their events came, all three finished on version 1 code. A
  new order used version 2.
- **Sleeping while waiting:** we set the app's idle time to 10 seconds and left
  one order waiting. When we looked 19 seconds later, the app was paused. After
  we sent the event, the run finished in about 2 seconds.
- **Cost:** the whole test, 105 runs and two versions, used 0.005 GB-hours. The
  Hobby plan includes 200 a month.

We did not test the other engines for this page, waits longer than two minutes,
or more than 100 runs at once. An earlier test with a Go app is in
[durable workflows in Go without a Temporal cluster](/articles/durable-workflows-go).

## When to stay on Temporal

- You use queries, updates, child workflows or many task queues.
- You need .NET, Java, Ruby or PHP workers.
- One app has more than 10,000 runs waiting at the same time.
- You need to run the engine inside your own network. Temporal is MIT licensed.
- Keeping Workers up is your only problem. Try Serverless Workers first: they
  start on AWS Lambda or Google Cloud Run when there is work, and are in public
  preview.

## Check it yourself

1. Write down one real workflow: count its steps, retries and waits.
2. Multiply by runs per month, then by each vendor's unit price. Add your
   hosting bill where you run the code.
3. Work out how many runs wait at once: runs per day times days of waiting.
   Compare it with each plan's limit.
4. Kill the process inside your most dangerous step. See whether finished steps
   run again and whether the idempotency key stays the same.

## Closer comparisons

- [Restate vs Temporal](/articles/restate-vs-temporal-order-workflow) for an
  order workflow
- [Prefect vs Temporal](/articles/prefect-vs-temporal-worker-crash) after a
  worker crash
- [Temporal vs Airflow](/articles/temporal-vs-airflow-backfills) for backfills
- [Vercel Workflow and Cloudflare Workflows
  alternatives](/articles/vercel-workflow-cloudflare-workflows-alternatives)
- [Trigger.dev and Inngest alternatives](/articles/trigger-dev-alternatives)
- [What a three-day sleep costs on each
  engine](/articles/workflow-sleep-days-without-idle-server#what-1000-sleeping-runs-cost)
- [Changing workflow code while runs are in
  flight](/articles/change-workflow-code-while-runs-in-flight)

## Sources

Vendor pages read on December 24, 2026:
[Temporal pricing](https://temporal.io/pricing),
[Temporal Cloud pricing](https://docs.temporal.io/cloud/pricing),
[Temporal Actions](https://docs.temporal.io/cloud/actions),
[Temporal Serverless Workers](https://docs.temporal.io/serverless-workers),
[Temporal license](https://github.com/temporalio/temporal/blob/main/LICENSE),
[Inngest pricing](https://www.inngest.com/pricing),
[Inngest usage limits](https://www.inngest.com/docs/usage-limits/inngest),
[Inngest repository](https://github.com/inngest/inngest),
[Trigger.dev pricing](https://trigger.dev/pricing),
[Hatchet pricing](https://hatchet.run/pricing),
[Hatchet repository](https://github.com/hatchet-dev/hatchet),
[Restate pricing](https://restate.dev/pricing/),
[Restate repository](https://github.com/restatedev/restate),
[DBOS pricing](https://www.dbos.dev/pricing),
[Conductor repository](https://github.com/conductor-oss/conductor),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/),
[Cloudflare Workflows limits](https://developers.cloudflare.com/workflows/reference/limits/),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/),
[Lambda durable functions](https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html),
[Upstash Workflow pricing](https://upstash.com/pricing/workflow),
[Vercel Workflows pricing](https://vercel.com/docs/workflows/pricing).
Gregale: [code-first workflows](/docs/code-workflows) and [plans](/docs/plans).
