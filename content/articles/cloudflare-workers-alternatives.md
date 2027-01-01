**The best Cloudflare Workers alternative depends on the limit you hit. For real Linux
containers, use Google Cloud Run, Fly.io or Gregale. For functions next to a frontend, use
Vercel. For functions next to other AWS services, use Lambda. For code that must still run
at the edge, compare Fastly Compute and Bunny. And check Cloudflare first: Containers and
Hyperdrive now solve two of the most common reasons to leave.**

| The limit you hit                            | Without leaving Cloudflare                                 | If you move                                                   |
| -------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------- |
| 128 MB of memory                             | Containers, up to 12 GiB                                   | [Cloud Run](#google-cloud-run), [Fly.io](#flyio)              |
| 10 ms of CPU on the free plan                | Workers Paid, $5 a month: 30 seconds, or 5 minutes at most | [Any container host](#hosts-that-run-containers)              |
| `sharp`, `ffmpeg` or another native program  | Containers                                                 | [Cloud Run](#google-cloud-run), [Gregale](#gregale)           |
| A Python package without a WebAssembly build | Containers                                                 | [Gregale](#gregale), [Cloud Run](#google-cloud-run)           |
| Too many connections to Postgres             | Hyperdrive, included in both plans                         | [Railway](#railway-and-render), [Gregale](#gregale)           |
| 10 GB in one D1 database                     | Postgres with Hyperdrive                                   | [Railway](#railway-and-render), [Render](#railway-and-render) |
| You watch each release by hand               | Gradual deployments: you set each percentage               | [Gregale](#gregale)                                           |
| You want to run it on your own servers       | `workerd`, the open-source Workers runtime                 | [Self-hosting](#open-source-and-self-hosted)                  |

_Gregale publishes this page. Each entry says where that platform is the better choice.
Prices and limits are from each vendor's own pages, checked on December 24, 2026; the team and
database prices on January 1, 2027._

## When to stay on Cloudflare Workers

Workers is hard to beat for small, fast code in front of a site: redirects, sign-in checks, A/B
tests, a JSON API that reads from KV. It runs in more than 300 cities, starts in a few
milliseconds and has no charge for traffic out. Workers Paid is $5 a month with 10 million
requests. Stay if your code fits these limits:

- **128 MB of memory** for each isolate, shared by all requests that it handles.
- **CPU time, not total time.** Free allows 10 ms a request. Paid allows 30 seconds, and you
  can raise it to 5 minutes. Time spent waiting for a database doesn't count.
- **JavaScript, TypeScript, Python or WebAssembly.** `child_process` and `worker_threads` can
  be imported, but they don't work.
- **Python through Pyodide.** FastAPI and pure Python packages run. Packages with C or Rust
  code need a WebAssembly build, and Cloudflare says that some don't have one yet.

Two older complaints are out of date. You can now set a **spending limit** that stops new
requests at an amount you choose. And **Containers** run any Linux image next to your Worker,
from $5 a month plus usage. They are the smallest move if the rest of your app is happy on
Workers. [Cloudflare Workers vs Containers for native
packages](/articles/cloudflare-workers-vs-containers-native-dependencies) has the numbers, and
[the free plan's limits](/articles/cloudflare-workers-free-tier-limits) are in a separate guide.

## What broke when we moved a Worker to a container

"Just move it to a normal server" sounds simple, so we tried it. On December 28, 2026 we took
a small Worker written with Hono, put [the server file below](#how-to-move-a-worker-to-a-normal-server)
around it, and ran it on Gregale, our own container platform. We didn't change a line of the
Worker:

| Part of the Worker                     | Result in the container                                                                       |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| Routes, a JSON `POST`, Web Crypto      | Worked. The first deploy took 23 seconds to build                                             |
| Variables from `env`                   | Worked, as environment variables                                                              |
| `env.DB`, a D1 database                | Status 500. A binding exists only on Cloudflare                                               |
| `waitUntil`, for work after the answer | **Stopped halfway.** A 3-second task finished 17 seconds later, when the next request came in |
| `sharp`, which doesn't run in a Worker | Worked: it shrank a 12-megapixel, 7.5 MB JPEG                                                 |

The image shows why people hit the limits. One resize took 193 to 200 ms of CPU, about 20 times
what the free Workers plan allows for a request, and the process grew from 98 to 229 MB, past the
128 MB that every Worker gets. No setting on Workers fixes the second one.

`waitUntil` is the part to plan for. A host that pauses or stops idle apps does it while your
background task is still running. On Gregale these two lines in `gregale.yaml` keep the app
running after a request, and then the same task finished after 3 seconds, on time:

```yaml
lifecycle:
  pause: when_idle
```

You pay for that extra time, until the app's idle timeout. Finishing the work before you answer
costs less, and it works on every host.

## Compare the alternatives

### Edge functions, the same kind of tool

| Platform                    | Languages                | CPU for one request        | Memory            | Free amount                                             |
| --------------------------- | ------------------------ | -------------------------- | ----------------- | ------------------------------------------------------- |
| **Cloudflare Workers**      | JavaScript, Python, Wasm | 10 ms free, 5 minutes paid | 128 MB            | 100,000 requests a day                                  |
| **Fastly Compute**          | Rust, JavaScript, Go     | 50 ms                      | 128 MB            | 10 million requests and 100 million CPU ms a month      |
| **Bunny Edge Scripting**    | JavaScript, TypeScript   | 30 seconds                 | 128 MB            | None. From $0.22 a month for the first million requests |
| **Netlify Edge Functions**  | JavaScript, TypeScript   | 50 ms                      | 512 MB per deploy | Part of each Netlify plan                               |
| **Supabase Edge Functions** | TypeScript               | 2 seconds                  | 256 MB            | 500,000 calls a month                                   |

All of them have a memory or CPU limit close to the one on Workers. If that limit is your
reason to leave, another edge platform won't help. Go to the next table.

### Hosts that run containers

| Platform                  | Free option                                                                 | Lowest paid option                                                        | Longest request                     | When nobody uses it                                              |
| ------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| **Cloudflare Containers** | None                                                                        | Workers Paid, $5 a month, plus usage                                      | No fixed limit                      | Sleeps after a time you set                                      |
| **Google Cloud Run**      | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month    | No plan: pay per use                                                      | 60 minutes                          | Scales to zero                                                   |
| **Fly.io**                | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                   | You set the idle limit              | A Machine can stop or suspend                                    |
| **Vercel**                | Vercel Hobby, for personal projects only                                    | Vercel Pro: $20 a month                                                   | 5 minutes, up to 800 seconds on Pro | No CPU charge while idle                                         |
| **AWS Lambda**            | 1 million requests and 400,000 GB-seconds a month                           | No plan: pay per use                                                      | 30 minutes                          | Costs nothing                                                    |
| **Railway**               | Railway Free: $5 of usage a month, for small apps                           | Railway Hobby: $5 a month, including $5 of usage                          | 15 minutes                          | Keeps running unless you turn on Serverless                      |
| **Render**                | Free web services that sleep after 15 minutes                               | Render Starter: $7 a month, 512 MB                                        | Not listed on its web services page | Paid instances run all the time                                  |
| **Gregale**               | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | 1 minute on Hobby, 15 on Scale      | Pauses about a second after the last request, then costs nothing |

**Deno Deploy is not an option for a new app.** The Deno team announced on October 9, 2026 that
it is joining Cloudflare, and Deno Deploy closes six months later, in April 2027. See
[what to do if you use it](/articles/deno-deploy-shutdown-april-2027-alternatives).

## What one API costs on each

Take an API with 3 million requests a month, spread over the whole day. Each request uses 20 ms
of CPU and takes 200 ms, because it waits for a database. It has 512 MB of memory:

| Platform                           | A month                                              |
| ---------------------------------- | ---------------------------------------------------- |
| **AWS Lambda**                     | $0.40, because the rest fits the monthly free amount |
| **Fly.io**                         | $3.69 for a shared-cpu-1x Machine that is always on  |
| **Railway Hobby**                  | About $5.50 for memory and CPU                       |
| **Cloudflare Workers**             | $5.60: the $5 plan and 30 million CPU ms over it     |
| **Render**                         | $7                                                   |
| **Google Cloud Run**               | Up to $10.50 with 1 vCPU, less when requests overlap |
| **Cloudflare Containers**, `basic` | About $12.70, always awake, with 1 GiB               |
| **Gregale Hobby**                  | $18.54: the $10 plan and 171 GB-RAM-hours over it    |

So for a small, busy API, Workers is already near the bottom, and price is a weak reason to move.
We are the most expensive one here, because this app never rests. If the same app is awake for
four hours a day, it fits in the $10 plan together with four others.

### What a team of five pays, with Postgres

Workers Paid is $5 a month for the whole account, and the price list has no charge per member. The
database is the part that's missing: PostgreSQL comes from another company, with a second bill and a
second list of people. For five developers and a database that is in use all day:

| Setup                    | How it adds up                                                    | A month                          |
| ------------------------ | ----------------------------------------------------------------- | -------------------------------- |
| **Workers and Neon**     | $5, and $19.35 for Neon's smallest size awake all month on Launch | $24.35, then storage and use     |
| **Workers and Supabase** | $5, and Supabase Pro at $25                                       | $30                              |
| **Railway Pro**          | $20, with $20 of usage in it and unlimited seats                  | From $20                         |
| **Render Pro workspace** | $25, an API and a worker at $7 each, Postgres at $6               | $45 and storage                  |
| **Vercel Pro**           | Five developers at $20                                            | $100, and a Marketplace database |
| **Gregale Scale**        | API, worker and database on one plan, 200 members                 | $99                              |

If the database rests at night, Gregale Pro covers the same setup for $30 and 50 members: it keeps a small
database awake for about 10 hours a day. So the move doesn't save a team money. It puts the code, the
database and the people in one place, and your code no longer has to fit in 128 MB.

## Each alternative in short

### Google Cloud Run

Any Linux container, up to 32 GiB of memory, in more than 40 regions. You pay while it handles a
request.

- **Better than Workers when:** you need a real container and your data is in Google Cloud.
- **Watch out for:** the first request after a quiet time waits until your container starts. A
  database is a separate product, and it runs all the time.

### Fly.io

Your Docker image runs in small virtual machines with local disks and a private network
between them. Fly.io is [closing 11 of its 17
regions](/articles/flyio-alternatives#if-your-flyio-region-is-closing) by the end of March
2027, which leaves six in North America, Europe and Asia.

- **Better than Workers when:** you want your whole app, not only functions, close to users on
  several continents.
- **Watch out for:** you choose regions, sizes and restarts yourself.

### Vercel

Functions in Node.js, Python, Go and others, and now also Docker images, next to your frontend.
You pay for active CPU and for memory. A function can have up to 4 GB on Pro.

- **Better than Workers when:** the app is Next.js or another frontend with a few API routes.
- **Watch out for:** Hobby doesn't allow commercial use, and Pro is per person.

### AWS Lambda

Functions with up to 10 GB of memory. They can start from a queue, a file upload or a database
change. Since November 2026 one call can take 30 minutes, not 15.

- **Better than Workers when:** your other services are already on AWS.
- **Watch out for:** you connect the API, access rules and logs yourself.
  [Lambda's timeout limits](/articles/aws-lambda-timeout-limit) explains what can cut a call
  off earlier.

### Railway and Render

Normal servers with a dashboard and a managed Postgres next to them. Railway bills usage by the
second. Render has a fixed price for each instance.

- **Better than Workers when:** you have an Express, Django or Rails app and don't want to change
  it. [Railway vs Cloudflare Workers](/articles/railway-vs-cloudflare-workers-typescript-api)
  runs one TypeScript API on both.
- **Watch out for:** a few regions, and an app that bills while nobody uses it.

### Fastly Compute and Bunny

The closest to Workers. Fastly compiles your code to WebAssembly. Bunny runs scripts on its CDN.

- **Better than Workers when:** your CDN is already there, or you don't want everything with one
  company.
- **Watch out for:** fewer building blocks around them than KV, D1, R2 and Durable Objects.

### Gregale

This is our platform. It runs Node.js, Python and Go from source, or any `linux/amd64` Docker
image, each app in its own Firecracker microVM. Your FastAPI or Express app runs without changes,
with native packages.

- **A bad release goes back by itself.** A new version gets 1%, 10%, 50% and then 100% of
  traffic. If server errors rise, the old version takes over again. This is in beta. On Workers
  you set each percentage and watch the errors yourself.
- **Idle apps cost nothing.** An app pauses about a second after its last request.
- **Postgres in the same place.** One command adds a managed database and its connection string.
- **Pricing:** Hobby $10, Pro $30 and Scale $99 a month, for the team and not per person. Pro covers 25
  apps with 1 GB each and 1,000 GB-RAM-hours. Its database can be awake about 10 hours a day, and on
  Scale day and night. A spend cap is on from the start. Gregale Free is $0 for 1 app with 256 MB and
  20 GB-RAM-hours a month.
- **Better than Workers when:** your code needs real Python, Node.js or a Docker image, and it is
  quiet for part of the day.
- **Watch out for:** one region, in Canada. For users far away, an edge platform is faster. App
  traffic out is included up to 100 GiB a month on Hobby and costs extra above it. A request can
  take one minute on Hobby, and a Worker has no such limit.

[Gregale vs Cloudflare Workers](/vs/cloudflare-workers) compares the two in detail.

## Open source and self-hosted

- **[workerd](https://github.com/cloudflare/workerd)** is the runtime of Workers itself, with an
  Apache 2.0 license. It is good for your own code. Cloudflare warns that it "is not a hardened
  sandbox", so don't run code from strangers in it without a virtual machine around it.
- **[OpenWorkers](https://github.com/openworkers/openworkers-runner)** (MIT) runs JavaScript
  workers and their crons on your own servers.
- **[Tako](https://tako.sh/blog/open-source-cloudflare-workers-alternative/)** runs the same
  `fetch` handler as a normal process on your own server, so native programs work.

You get no edge network with any of them. You look after the server, updates and TLS.

## How to move a Worker to a normal server

You don't have to move everything. Often one route is the problem. Keep the Worker in front and
[send only that route to another host](/articles/cloudflare-worker-proxy-fastapi).

To move the whole Worker, put a small server around it. This runs an existing `fetch` handler on
Node.js with `npm install @hono/node-server`:

```js
import { serve } from '@hono/node-server';
import worker from './worker.js';

const ctx = {
  waitUntil: (promise) => promise.catch(console.error), // log it, don't crash
  passThroughOnException() {},
};

serve({
  fetch: (request) => worker.fetch(request, process.env, ctx),
  port: Number(process.env.PORT ?? 3000),
});
```

The `catch` matters: without it, one failed background task stops the whole Node.js process.
Bindings such as `env.DB` don't exist outside
Cloudflare. Replace them one at a time:

| On Workers          | Elsewhere                                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Secrets, vars**   | Environment variables                                                                                           |
| **R2**              | Keep it. R2 has an S3 API, so any S3 client can read it from outside                                            |
| **D1**              | Postgres. D1 is SQLite, so check types and dates                                                                |
| **KV**              | Redis, or a Postgres table with an expiry column                                                                |
| **Cron Triggers**   | The new host's cron, or a scheduled request                                                                     |
| **`waitUntil`**     | Finish the work before you answer, or [keep the app running](#what-broke-when-we-moved-a-worker-to-a-container) |
| **Durable Objects** | The hardest part. Use database rows with locks, and plan this first                                             |

Then try it on the new host before you change DNS. On Gregale:

```bash
gregale deploy --dry-run        # shows what it found and how it will start
gregale deploy --name my-api
gregale add postgres --app my-api
```

If the Worker only serves files, [move the static site](/docs/migrate-cloudflare-workers-static-site).
[Container compatibility](/docs/container-compatibility) lists what an image needs.

## Sources

Checked against each vendor's own pages on December 24, 2026:
Cloudflare's [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[Python packages](https://developers.cloudflare.com/workers/languages/python/packages/),
[Node.js APIs](https://developers.cloudflare.com/workers/runtime-apis/nodejs/),
[Containers pricing](https://developers.cloudflare.com/containers/pricing/),
[Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/),
[D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and
[gradual deployments](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/);
[Fastly Compute limits](https://docs.fastly.com/products/compute-resource-limits) and
[pricing](https://www.fastly.com/pricing/),
[Bunny Edge Scripting limits](https://docs.bunny.net/scripting/limits) and
[pricing](https://docs.bunny.net/scripting/pricing),
[Netlify Edge Functions limits](https://docs.netlify.com/build/edge-functions/limits/),
[Supabase Edge Functions limits](https://supabase.com/docs/guides/functions/limits) and
[pricing](https://supabase.com/docs/guides/functions/pricing),
[Cloud Run pricing](https://cloud.google.com/run/pricing) and
[timeout](https://docs.cloud.google.com/run/docs/configuring/request-timeout),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Vercel pricing](https://vercel.com/pricing) and
[function limits](https://vercel.com/docs/functions/limitations),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/) and
[quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html),
[Railway pricing](https://railway.com/pricing) and
[limits](https://docs.railway.com/networking/public-networking/specs-and-limits),
[Render pricing](https://render.com/pricing),
[Deno is joining Cloudflare](https://deno.com/blog/cloudflare) and
[Gregale pricing](/pricing).
The Worker was moved and measured on Gregale's production servers on December 28, 2026, with
Node.js 24. The cost table uses a 720-hour month for Cloudflare Containers, US prices and each vendor's
monthly free amounts. It leaves out the database, traffic out and an API Gateway for Lambda.
