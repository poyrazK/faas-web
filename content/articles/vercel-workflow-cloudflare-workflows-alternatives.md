**Vercel Workflow and Cloudflare Workflows both run your workflow code on
their own platform: Vercel's as Vercel Functions, unless you run another
"World" yourself, and Cloudflare's as Worker scripts. Alternatives split by
where the code runs instead. Inngest, Hatchet and Upstash Workflow call code
on the host you already use. Trigger.dev runs TypeScript tasks on its own
machines. Temporal, Restate and DBOS suit teams that want to run the engine
themselves. Gregale runs the workflow inside your own Node, Python or Go app,
on a host that scales to zero, with no per-step fee.** Vendor facts below are
from each vendor's pages on December 6, 2026; a dash means we didn't find the
figure there. The Gregale results are from
runs on production the same day.

## At a glance

| Engine                       | Where the workflow code runs           | How it bills                                                      | Steps per run                               | Longest sleep                           | Languages                                          |
| ---------------------------- | -------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------- | --------------------------------------- | -------------------------------------------------- |
| Vercel Workflow              | Vercel Functions, or a World you run   | $0.02 per 1,000 events, data written and retained, plus functions | 10,000                                      | No limit                                | JavaScript, TypeScript; Python in beta             |
| Cloudflare Workflows         | Cloudflare Workers                     | Steps, CPU time, requests and storage                             | 1,024 on Free; 10,000 on Paid, up to 25,000 | 365 days                                | Not stated; examples are TypeScript                |
| Inngest                      | Your app, called over HTTP             | Executions: each run and each step; 50,000 a month free           | —                                           | Run lifetime 30 days Free, 366 Business | TypeScript, Python, Go, Kotlin                     |
| Trigger.dev                  | Trigger.dev's machines                 | Compute seconds plus $0.000025 per run                            | —                                           | No maximum run duration                 | TypeScript                                         |
| AWS Lambda durable functions | AWS Lambda                             | $8 per million durable operations, plus Lambda compute            | —                                           | Executions run up to one year           | JavaScript, TypeScript, Python, Java, Go, Rust, C# |
| Gregale                      | Your Gregale app, which scales to zero | The seconds the app is awake; no per-step fee                     | 1,000 operations                            | 30 days Hobby, 90 Pro, 365 Scale        | Node, Python, Go                                   |

## Vercel Workflow

Vercel Workflows run multi-step logic as durable code that retries failed
steps, waits for outside events and resumes after crashes and deploys. You
write it with the open-source Workflow SDK in JavaScript or TypeScript; Python is in
beta. Vercel lists setup guides for Next.js, Express, Fastify, Hono, Nitro,
Nuxt, SvelteKit, Astro and others.

- **Where it runs.** On Vercel the SDK uses the Vercel World. Elsewhere you
  pick another World, such as the Postgres World or a community one, and run
  it yourself. Locally it uses a Local World with no setup.
- **Billing.** Each run, step and sleep produces events: three for the run,
  three per step and two per sleep. Hobby includes 50,000 events and 1 GB of
  data written a month; beyond that, events are $0.02 per 1,000, data written
  $0.50 per GB and data retained $0.50 per GB-month. Step code runs on Vercel
  Functions at their normal rates. A suspended run "uses no compute". Hobby is
  for non-commercial use; Pro is $20 a month.
- **Limits.** 10,000 steps and 25,000 events per run, 50 MB per payload and
  2 GB of stored data per run. Sleeps and runs have no time limit.
- **Retries.** A failed step retries 3 times by default, 4 attempts in total.
  `FatalError` fails at once; `RetryableError` sets the delay.
- **Waiting for input.** Hooks, resumed by token from outside the run, and
  webhooks with their own URL. Vercel notes that a hook token "doesn't
  authenticate the sender".

## Cloudflare Workflows

Cloudflare Workflows are Worker scripts. `step.do` runs and records a step,
`step.sleep` pauses, and `step.waitForEvent` waits for an event sent with
`instance.sendEvent` from a Worker or through the REST API.

- **Billing.** Workers Standard pricing: requests, CPU time, steps and
  storage. Workers Paid, with its $5 monthly minimum, includes 10 million
  requests, 30 million CPU milliseconds, 500,000 steps and 1 GB-month of
  storage; extra steps are $0.80 per 100,000. A workflow that sleeps or waits
  uses no CPU time. Workers Free allows 3,000 steps a day.
- **Limits.** CPU time per step is 10 ms on Free; on Paid it is 30 seconds by
  default and can be raised to 5 minutes. A step result or event payload is at
  most 1 MiB, and an instance keeps at most 100 MB of state on Free and 1 GB
  on Paid. Completed instances are kept 3 days on Free, and 7 days by default
  on Paid (up to 30).
- **Retries.** `step.do` retries 5 times by default, starting at 10 seconds
  with exponential back-off, and times out after 10 minutes.
  `NonRetryableError` fails the instance at once.
- **Waiting for input.** `step.waitForEvent` waits 1 second to 365 days, 24
  hours by default. An event sent before the wait starts is buffered. A wait
  that times out throws, and the instance fails unless you catch it.

## Why teams look past them

- **The workflow lives where the platform lives.** Vercel Workflow outside
  Vercel means running a World yourself, such as a Postgres World. Cloudflare
  Workflows means writing the workflow as a Worker script.
- **Per-step billing.** Both bill each step or event. That's cheap per run,
  but it adds a second meter next to the compute your step code uses.
- **Limits on step code.** On Cloudflare a step's CPU time is 30 seconds by
  default on Paid, and 10 ms on Free.

If your app is already on Vercel or Cloudflare and the limits fit, the
built-in engine is usually the simplest choice.

## The other alternatives

- **Inngest** calls functions in your own app over HTTP, so your code stays on
  your host. It bills executions: a run with five steps uses six. 50,000 a
  month are free. See [Inngest alternatives](/articles/trigger-dev-alternatives#if-youre-leaving-inngest).
- **Trigger.dev** runs your TypeScript tasks on its own machines, with no
  maximum run duration. Waits longer than 5 seconds don't count toward
  compute. See [Trigger.dev alternatives](/articles/trigger-dev-alternatives).
- **Temporal, Restate, Hatchet and DBOS** are engines you can run yourself;
  see [Temporal alternatives](/articles/temporal-alternatives).
- **AWS Lambda durable functions** checkpoint steps and waits inside a Lambda
  function and aren't billed for duration while they wait.

## Gregale

On Gregale a workflow is an `async` function in the app you already deploy.
`serveWorkflows` returns a Fetch handler, so it mounts in Hono, Express, Bun
or `node:http`. Python and Go apps use their own SDKs.

| Vercel Workflow / Cloudflare Workflows | Gregale (Node)                              |
| -------------------------------------- | ------------------------------------------- |
| A step / `step.do`                     | `wf.step(name, fn, { retry })`              |
| `sleep()` / `step.sleep`               | `wf.sleep(name, '3d')`                      |
| A hook / `step.waitForEvent`           | `wf.waitForEvent(name, { event, timeout })` |
| `resume()` / `instance.sendEvent`      | `POST /v1/workflows/runs/{id}/events`       |
| `FatalError` / `NonRetryableError`     | `NonRetryableError`                         |

- **Billing.** No workflow units. The app is billed for the seconds it is
  awake, at plan memory plus 8 MB, out of the plan's included hours. It pauses
  about a second after a call and parks after its idle timeout, so a sleeping
  run costs nothing. Plans are Hobby ($10 a month), Pro ($30) and Scale ($99).
- **Limits.** 1,000 operations and 1.5 MiB of recorded results per run, and
  960 KiB per call. A sleep or wait lasts up to 30 days on Hobby, 90 on Pro
  and 365 on Scale. An app holds 100 sleeping or waiting runs on Hobby, 1,000
  on Pro and 10,000 on Scale, beyond the 10, 50 or 200 it runs at once.
- **Retries.** 3 attempts with exponential back-off by default, set per step.
- **What's missing.** Gregale isn't open source, and its SDKs aren't on npm or
  PyPI yet: you install them from GitHub. A run has fewer operations than on
  Vercel or Cloudflare Paid.

## Tested on Gregale, December 6, 2026

We deployed one Hono app on Node 22 with four workflows and ran them:

- **Sleep and event.** A trial follow-up slept 1 minute, loaded usage in two
  parallel steps, and waited for a `trial_extended` event. It finished a
  second after we sent the event.
- **Approvals.** An agent workflow asked for approval twice. We approved a
  refund and rejected an email, and the run finished with the email skipped.
  A tool call with a refund of 0 threw `NonRetryableError` and failed on its
  first attempt.
- **Webhook wait.** A checkout waited for `payment_succeeded`. One order was
  fulfilled 4 seconds after its event; another was cancelled when its
  1-minute window ran out, at exactly 1 minute.
- **Polling.** An export was checked every minute and was ready on the fourth
  check.

Several steps ran twice. The platform returned a 503 for a call after the app
had already run it, and Gregale called again 5 seconds later. Each repeat
carried the same idempotency key, `workflow/<run-id>/<step>`. Every engine
here delivers steps at least once, so pass that key to anything with side
effects. The code is in
[Durable workflows in Node.js](/articles/durable-workflows-nodejs).

## How to choose

- **Your app is on Vercel and you want workflows next to it:** Vercel
  Workflow.
- **Your backend is already Workers:** Cloudflare Workflows.
- **Your app stays on its current host and you want a managed engine:**
  Inngest or Hatchet.
- **Long TypeScript tasks and no servers of your own:** Trigger.dev.
- **The app and its workflows on one platform that scales to zero, in Node,
  Python or Go:** Gregale, on Hobby or above.

## Sources

Vendor pages read on December 6, 2026:
[Vercel Workflow](https://vercel.com/docs/workflow),
[Vercel Workflow pricing](https://vercel.com/docs/workflows/pricing),
[Vercel Workflow concepts](https://vercel.com/docs/workflows/concepts),
[Workflow SDK deploying](https://workflow-sdk.dev/docs/deploying),
[Cloudflare Workflows](https://developers.cloudflare.com/workflows/),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/),
[limits](https://developers.cloudflare.com/workflows/reference/limits/),
[events](https://developers.cloudflare.com/workflows/build/events-and-parameters/)
and [sleeping and retrying](https://developers.cloudflare.com/workflows/build/sleeping-and-retrying/),
[Inngest pricing](https://www.inngest.com/pricing),
[Trigger.dev pricing](https://trigger.dev/pricing),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/).
Gregale: [code-first workflows](/docs/code-workflows),
[install the SDKs](/docs/sdks), [plans](/docs/plans).
