**A TypeScript backend can run as cloud functions or as an ordinary Node
server, and the same business code fits both if you keep the platform glue
thin. In our test, one module of handlers served both an AWS Lambda entry
point and a `node:http` server. Lambda needed a bundling step and a native
`sharp` binary for Linux that pushed the zip to 7.9 MB. The server ran the
`.ts` files directly on Node with no build and was listening in under
200 ms.**

```text
src/app.ts      getOrder(), thumbnail(), nightlyReport()   ← shared, no platform types
src/lambda.ts   http(APIGatewayProxyEventV2), nightly(ScheduledEvent)
src/server.ts   node:http on $PORT: GET /orders/:id, GET /thumb, POST /tasks/nightly
```

## What we tested

On 21 December 2026 we wrote a small TypeScript service with three jobs: a
JSON endpoint backed by Postgres (`pg`), an image endpoint using `sharp`,
and a nightly report. TypeScript 5.9 checked all three files in 0.87
seconds with strict settings and no errors.

| Step              | Lambda entry point                                                              | Node server                                           |
| ----------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Build             | esbuild bundle in 0.19 s: 185 KB with `pg` inside, `sharp` external             | None: Node strips the types at startup                |
| Native dependency | Install `sharp` for `linux-arm64` separately; our Mac had only the macOS binary | Installed by `npm ci` on the machine that runs it     |
| Package           | 7.9 MB zip, 18.3 MB unzipped, 138 files (16 MB of it libvips)                   | The repository                                        |
| Start             | Bundle import 39 ms on our laptop                                               | Listening in 45 to 161 ms warm, 851 ms on a cold disk |
| HTTP endpoints    | Via API Gateway or a function URL event                                         | `/orders/o_1` 200, `/thumb?w=200` 200 (140-byte WebP) |
| Scheduled task    | `nightly(event)` triggered by EventBridge                                       | `POST /tasks/nightly` 200, called by any scheduler    |

We ran the server locally; we didn't deploy either version to AWS, so
there are no cold-start figures from Lambda here.

## What changes between the two

### Request shapes

Lambda passes an `APIGatewayProxyEventV2` and expects a result object, with
binary bodies as base64 and `isBase64Encoded: true`. A server gets a stream
and writes headers and bytes. Keeping both files under 30 lines means
moving later is a rewrite of the glue, not the app.

### Native modules

`sharp`, `bcrypt`, `canvas` and Prisma's engines ship per-platform
binaries. For Lambda you build or install them for the function's
architecture (`npm install --os=linux --cpu=arm64 sharp`), or build inside
a container image. A server installs them where it runs.

### Limits you design around

Lambda's [quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)
allow 50 MB zipped uploads through the API and 250 MB unzipped including
layers, 6 MB synchronous request and response bodies, and 15 minutes per
invocation. A server has none of these, but it needs a process manager,
graceful shutdown on `SIGTERM` and someone to scale it.

### State between requests

Both keep module-level state while warm, so a `pg.Pool` created at import
time is reused. On Lambda each concurrent request gets its own execution
environment and its own pool; cap the pool at 1 or 2 connections or put a
pooler in front of Postgres.

## Which to pick

- **Functions:** spiky traffic with long idle periods, event triggers from
  your cloud (queues, storage, schedules), and handlers that fit in seconds
  and a few MB of payload.
- **A Node server:** steady traffic, WebSockets or streaming, native
  modules, long requests, or a framework (Hono, Fastify, NestJS) you want
  to run unchanged.
- **Both:** keep business code in plain modules and write one thin entry
  point per target.

## Verify it

```bash
npx tsc -p . --noEmit
npx esbuild src/lambda.ts --bundle --platform=node --format=esm \
  --external:sharp --outfile=dist/lambda.mjs
node src/server.ts   # Node 23.6+ strips TypeScript types by default
```

## On Gregale

On Gregale (we run it), both shapes run without a separate gateway. A
function uses the `node22` or `node24` runtime with a Fetch-style handler
(`export default { fetch(request, env, ctx) }`), loaded once and kept
between requests, and must start responding within 30 seconds by default.
An existing Node server deploys as an app, built from source or from your
image, and a cron sends `POST /tasks/nightly` on a schedule. Both pause about
a second after their last request.

Related: [functions on Gregale](/docs/functions),
[Railway or Cloudflare Workers for a TypeScript API](/articles/railway-vs-cloudflare-workers-typescript-api) and
[Lambda or Fargate for batch jobs](/articles/lambda-vs-fargate-batch-jobs-cost).

Sources: AWS Lambda quotas, runtimes and memory documentation; Node.js and
TypeScript documentation; esbuild and sharp installation documentation,
checked 21 December 2026; the build and run test described above.

When the compiled code crashes, the log names a line in the bundle. See [readable stack traces for bundled Node.js code](/articles/readable-stack-traces-minified-node).
