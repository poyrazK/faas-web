**A Vercel Function can run for up to 300 seconds (5 minutes) on Hobby and up to 800 seconds on Pro and Enterprise, where a beta also allows 1,800 seconds (30 minutes) for a single function.** The default is 300 seconds on every plan, and you raise it with `maxDuration`. Past the limit Vercel stops the function and the caller gets a `504` with [`FUNCTION_INVOCATION_TIMEOUT`](https://vercel.com/docs/errors/FUNCTION_INVOCATION_TIMEOUT). Other timeouts look the same from the outside, so first find out which one you hit.

| What you see                                                                     | Which limit it is                                                                                                   | What to do                                                                                                                                  |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `504 FUNCTION_INVOCATION_TIMEOUT` after 300 seconds                              | The default on every plan                                                                                           | [Raise `maxDuration`](#how-to-raise-the-vercel-timeout) on Pro, or [move the work out](#when-the-work-takes-longer-than-the-limit) on Hobby |
| The same `504` after a shorter time, such as 10 or 60 seconds                    | A lower `maxDuration` in code, in `vercel.json` or in the project settings, or a project without fluid compute      | [Check what the deployment got](#check-the-limit-a-deployment-got)                                                                          |
| `TypeError: fetch failed` after about 300 seconds, with `maxDuration` set higher | Node's own `fetch` timeout, not Vercel's                                                                            | [Change the fetch timeout](#your-fetch-can-time-out-before-vercel-does)                                                                     |
| `TimeoutError: The operation was aborted due to timeout`                         | An `AbortSignal.timeout()` in your code or a library                                                                | Find it and raise it                                                                                                                        |
| `504 MIDDLEWARE_INVOCATION_TIMEOUT`                                              | Middleware must [return a response within 25 seconds](https://vercel.com/docs/errors/MIDDLEWARE_INVOCATION_TIMEOUT) | Move the slow call into a function                                                                                                          |
| An Edge function fails after 25 seconds                                          | It must start its response within 25 seconds                                                                        | Send the first bytes early, or use the Node.js runtime                                                                                      |
| `502 ROUTER_EXTERNAL_TARGET_ERROR` after 120 seconds                             | A rewrite to your own backend [waits 120 seconds](https://vercel.com/docs/errors/ROUTER_EXTERNAL_TARGET_ERROR)      | Answer sooner, or send data at least every 120 seconds                                                                                      |

_Gregale publishes this page. Vercel's limits come from its own docs, checked
on December 24, 2026. The `fetch` test is our own, run the same day. Gregale's
limits come from its [plans page](/docs/plans)._

## Vercel Function timeout by plan

These are the limits with fluid compute, which Vercel turned on by default for
new projects on April 23, 2025.

| Plan       | Default | Maximum | Extended maximum (beta) |
| ---------- | ------: | ------: | ----------------------: |
| Hobby      |   300 s |   300 s |           Not available |
| Pro        |   300 s |   800 s |                 1,800 s |
| Enterprise |   300 s |   800 s |                 1,800 s |

- **They cover Node.js, Bun and Python functions.** The clock counts everything
  the invocation does, including sending a streamed response. Streaming shows
  progress to the user; it doesn't add time.
- **The 1,800-second beta is per function.** It needs Node.js 22, 24 or 26, Bun,
  or Python 3.12 to 3.15, and you set it in code or `vercel.json`. A project
  default can't go above 800 seconds. It works with Secure Compute and Static
  IPs, not with BYOC.
- **Work in `waitUntil()` or Next.js `after()` shares the same clock.** The user
  gets the answer sooner, but the function doesn't get more time.
- **Edge functions** must start sending a response within 25 seconds and can
  then stream for up to 300 seconds.

**Why do some guides say 10 or 60 seconds?** They quote limits from before fluid
compute was the default. If your project is older than April 2025, open its
Functions settings and check that fluid compute is on.

## How to raise the Vercel timeout

In a Next.js App Router route, export `maxDuration` from the route file:

```ts
// app/api/report/route.ts
export const maxDuration = 800; // seconds: needs Pro or Enterprise

export async function POST(request: Request) {
  // ...
}
```

**Server Actions** take the limit of the page that uses them, so export
`maxDuration` from that `page.tsx`, [not from the file with the action](https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config/maxDuration).

In the Pages Router and in plain Node.js `/api` files, it goes in the exported
`config` object:

```ts
// pages/api/report.ts
export const config = { maxDuration: 800 };
```

For Python, Go, Ruby and Rust, and Next.js before 13.5, set it per path in
`vercel.json`. A FastAPI, Flask or Django app builds into one function, so use
its entrypoint file as the key. If your Next.js project has a `src` folder, the
path starts with `src/`:

```json
{
  "functions": {
    "api/report.py": { "maxDuration": 800 },
    "app/main.py": { "maxDuration": 300 }
  }
}
```

For the whole project, open **Settings → Functions → Advanced Settings** and
change **Default Max Duration**. A value in code wins over `vercel.json`, and
`vercel.json` wins over the dashboard. Every change needs a new deployment.

### Check the limit a deployment got

```bash
vercel inspect <deployment-url> --json
```

Each function's limit is its `timeout` field. The plain output doesn't show it.
If the number is lower than you set, the path in `vercel.json` probably doesn't
match the file.

A longer limit also means a longer bill when something hangs. You pay for
memory while the invocation runs, so a function that waits 10 minutes on a dead
API pays for 10 minutes of memory.

## Your fetch can time out before Vercel does

On Pro you can set `maxDuration = 800`, call a slow API with `fetch`, and still
fail at about 300 seconds. The cause isn't Vercel. Node's built-in `fetch` waits
[at most 300 seconds for the response headers](https://github.com/nodejs/undici/blob/main/docs/docs/api/Client.md),
and at most 300 seconds between two pieces of the body.

We checked this on our own machine with Node 26.5.0 and a server that answers
after 400 seconds:

| Call                                       | Server                                | Result                                                                  |
| ------------------------------------------ | ------------------------------------- | ----------------------------------------------------------------------- |
| `fetch(url)`                               | Sends nothing for 400 s               | Failed at 301 s: `TypeError: fetch failed`, cause `HeadersTimeoutError` |
| `fetch(url)`                               | Sends headers, then stops             | Failed at 301 s: `TypeError: terminated`, cause `BodyTimeoutError`      |
| `fetch(url)`                               | Sends a few bytes regularly for 400 s | Worked, 400 s                                                           |
| `http.get(url)`                            | Sends nothing for 400 s               | Worked, 400 s                                                           |
| undici `fetch` with both timeouts set to 0 | Sends nothing for 400 s               | Worked, 400 s                                                           |

We ran it locally, not on Vercel. The 300 seconds come from the Node library,
so your logs show `UND_ERR_HEADERS_TIMEOUT` when this is the problem.

If you control the slow API, let it send something while it works. If you don't,
install `undici` and give that one call a longer limit:

```ts
import { fetch, Agent } from 'undici';

const slowApi = new Agent({ headersTimeout: 780_000, bodyTimeout: 780_000 });

const response = await fetch('https://slow-api.example.com/report', {
  dispatcher: slowApi,
});
```

Keep the number below `maxDuration`. Then your code sees the error and can
answer with something useful before Vercel stops it.

## Why a function times out when it shouldn't

Vercel's error page lists the usual causes: a slow API or database, a code path
that never returns a response, an infinite loop, and errors from an upstream
service. Before you raise the limit:

- **Put a short timeout on every call you make.** `fetch(url, { signal:
AbortSignal.timeout(10_000) })` fails after 10 seconds with a clear error, in
  place of a `504` after 300.
- **Limit the database too.** Set a
  [statement timeout](/articles/postgres-statement-timeout), so one slow query
  can't hold the function until it is stopped.
- **Close idle connections before the instance sleeps.** Requests that hang after
  a quiet period often use a connection the database already closed. Vercel's
  [`attachDatabasePool`](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package)
  closes idle ones before the instance is suspended.
- **Return on every branch,** error paths included. In `/api` files, a handler
  that never calls `res.end()` or `res.json()` runs until the limit.
- **Read the last log line** before the timeout. It usually names the step that
  hung.

If the browser has to wait for a long response, send progress while the work
runs. Vercel keeps idle HTTP/2 connections open with PING frames, but HTTP/1.1
has nothing like it, so a proxy in between may close a silent connection.

## When the work takes longer than the limit

If the work takes longer than your plan allows, the request shouldn't wait for
it:

1. The route checks the input, stores a job and answers `202 Accepted` with a
   job ID.
2. Something outside the request runs the job and saves the result.
3. The client asks a status route, or you send a webhook when it's done.

```ts
// app/api/reports/route.ts
export async function POST(request: Request) {
  const input = await request.json();
  const id = crypto.randomUUID();
  await enqueue({ id, input }); // your queue or job runner
  return Response.json({ id, status: 'queued' }, { status: 202 });
}
```

Where the job runs is the real choice:

| Option                                                   | Good for                                                                    | Watch out for                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------- |
| [Vercel Workflows](https://vercel.com/docs/workflows)    | Work that splits into steps, with waits of minutes to months                | Each step is still a function with its own limit      |
| [Vercel Queues](https://vercel.com/docs/queues) (beta)   | Many independent items, each shorter than the function limit                | One item can't run longer than a function             |
| [Vercel Daemons](https://vercel.com/docs/daemons) (beta) | A process that keeps pulling work                                           | Takes no inbound traffic; runs from a container image |
| A worker or job on another host                          | One long run, large tools such as FFmpeg, or code you want to keep portable | A second platform to deploy and watch                 |

If your app already lives on Vercel, try Workflows first.

## Running the long part on Gregale

Be clear about one thing first: Gregale's HTTP request timeouts are mostly
shorter than Vercel's, 30 seconds on Free, 1 minute on Hobby, 5 minutes on Pro
and 15 minutes on Scale. Moving a slow request handler to Gregale won't give it
more time on most plans. What it has for this is the background side:

| Gregale plan   | Longest job task | Running workers per account |
| -------------- | ---------------: | --------------------------: |
| Free ($0)      |          no jobs |                  no workers |
| Hobby ($10/mo) |        5 minutes |                           1 |
| Pro ($30/mo)   |       30 minutes |                           3 |
| Scale ($99/mo) |           1 hour |                          10 |

- **A job** runs a container to the end, with retries and a time limit per task.
  See [jobs](/docs/jobs).
- **A background service** is a process with no public address that runs until
  you stop it, so no time limit applies to a single task. You pay for its memory
  while it runs. See [several services in one project](/docs/multi-service).

[Fixing an n8n Cloud webhook timeout](/articles/fix-n8n-cloud-webhook-timeout-524)
builds this pattern from start to finish: a small API that answers `202` with a
job ID, and a worker that does the slow part.

Other platforms cap request time too: see
[the AWS Lambda timeout](/articles/aws-lambda-timeout-limit) and
[the Cloud Run timeout](/articles/cloud-run-timeout-limit).

## When to stay on Vercel

- **The work fits in 800 seconds.** On Pro, set `maxDuration` and you're done.
  Up to 30 minutes works too if your runtime is on the beta list.
- **The work splits into short steps.** Workflows keep it next to the app that
  starts it.
- **You're on Hobby and the work fits in 5 minutes.** Gregale's Hobby jobs have
  the same 5-minute cap, so moving buys you nothing there.

Move the slow part when one run needs more than 30 minutes, or when you want a
process that keeps running between tasks.

## What we checked

Vercel's limits, settings and error causes are from its docs on December 24,
2026: [maximum duration](https://vercel.com/docs/functions/configuring-functions/duration),
[function limits](https://vercel.com/docs/functions/limitations),
[fluid compute](https://vercel.com/docs/fluid-compute) and
[general limits](https://vercel.com/docs/limits). We did not run a timeout test
on Vercel itself. The five `fetch` results are from one run on a local machine.
The Gregale limits are from its plans page on the same date.

If the user doesn't need the result right away, [answer first and finish the work in the background](/articles/return-response-and-finish-work-in-background).
