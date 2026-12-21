**The main Cloudflare Workers alternatives in 2026 are Gregale, Google Cloud Run, Fly.io, Vercel, AWS Lambda, Railway and Render.** Deno Deploy, a common pick on older lists, shuts down in April 2027 now that the Deno team has joined Cloudflare. Cloudflare Workers is unbeatable for ultra-low-latency global edge logic across 300+ PoPs, zero egress charges, and lightweight TypeScript isolates starting at $5/month. Teams look for a Cloudflare Workers alternative when they hit V8 isolate constraints — such as needing full CPython/FastAPI/FastMCP native wheels, unmodified Docker containers, standard TCP Postgres connections without Hyperdrive/external providers, long-running background workflows, or automatic 1%→100% canary rollbacks. Gregale runs standard Linux/amd64 containers and full Node 24, Python 3.13, and Go 1.24 apps inside isolated Firecracker microVMs that pause billing ~1 second after each request.

Already using a Worker? You can [keep it and proxy one route to FastAPI](/articles/cloudflare-worker-proxy-fastapi) instead of moving the whole app.

_Gregale publishes this page. Each entry says where that platform is the better choice, and every price names its vendor and comes from that vendor's own pricing page or docs, checked on November 26, 2026. Vercel, AWS Lambda, Deno Deploy and Fly.io's free plan were checked on December 6, 2026._

## Why teams look for a Cloudflare Workers alternative

- **Isolate & Python runtime walls.** Cloudflare Workers execute inside V8 isolates (with Python Workers running via Pyodide/WebAssembly inside 128 MB limits), so apps depending on native C/Rust Python extensions, arbitrary Linux binaries, or legacy frameworks often require rewrites or moving to Cloudflare Containers.
- **CPU execution caps per invocation.** Workers Free caps active CPU time at 10 ms per invocation, and Workers Paid defaults to 30 seconds (up to 5 minutes max), with extra billing across CPU, memory, and disk when using Cloudflare Containers. [Cloudflare Workers free tier limits](/articles/cloudflare-workers-free-tier-limits) covers the 100,000-requests-a-day cap and what happens past it.
- **Managed PostgreSQL & canary safety.** Workers pairs best with D1/KV/R2 or external Postgres over Hyperdrive; getting bundled managed PostgreSQL with coordinated code+DB PITR rollback and default 1%→100% 5xx canary rollbacks requires moving off isolates.

## At a glance

| Platform               | Free option                                                                 | Cheapest paid option                                                                       | How compute is billed                                                   | Idle apps                                                      |
| ---------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Gregale**            | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps                                                      | By memory and time, CPU included, only while an instance runs           | Pauses about a second after its last request and stops billing |
| **Cloudflare Workers** | Workers Free: $0/month, 100k requests/day, 10 ms CPU/invocation             | Workers Paid: $5/month (10M requests + 30M CPU ms); Containers bill CPU/RAM/disk per 10 ms | Active CPU ms + requests (and Container CPU/RAM/disk); zero egress fees | Idle isolates cost nothing; Containers scale to zero           |
| **Google Cloud Run**   | 180k vCPU-s, 360k GiB-s and 2M requests a month                             | Pay per use                                                                                | While starting, shutting down, or handling a request                    | Scales to zero; minimum instances bill while idle              |
| **Fly.io**             | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                                    | By the second while a Machine runs                                      | Machines stop/suspend on idle                                  |
| **Vercel**             | Vercel Hobby (non-commercial)                                               | Vercel Pro: $20/month per seat + metered Fluid Compute & egress                            | Active CPU + provisioned memory + egress                                | Fluid Compute pauses when idle                                 |
| **Render**             | Render Free: 750 hours, 512 MB; sleeps after 15m                            | Render Starter: $7/month for 512 MB, 0.5 CPU                                               | Fixed monthly per instance                                              | Paid instances run all the time                                |
| **AWS Lambda**         | 1 million requests and 400,000 GB-seconds a month                           | No plan: pay per use                                                                       | $0.20 per million requests plus $0.0000166667 per GB-second (x86)       | Nothing bills while idle                                       |

## The alternatives

### Gregale

A Firecracker microVM backend cloud for full Linux APIs, Docker containers, managed PostgreSQL, background jobs, workflows, and Streamable HTTP MCP servers in one CLI (`gregale deploy`). Unlike edge isolates, your FastAPI, Express, Go, or Docker app runs unmodified with full Linux/amd64 compatibility, pauses billing ~1 second after each request, and rolls out every release through 1% → 10% → 50% → 100% with automatic 5xx rollback.

- **Pricing:** Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month, and stops at the allowance rather than billing you. Paid plans are Hobby $10, Pro $30 and Scale $99 a month; Hobby covers 5 apps with 512 MB each and 200 GB-RAM-hours. Compute is billed by memory and time, CPU included, only while an instance runs, up to a default hard spend cap.
- **Better than Cloudflare Workers when:** you want full CPython/FastAPI/FastMCP (`uvicorn`, native C libraries), unmodified Dockerfiles, bundled managed PostgreSQL with code+DB rollback, durable inbound webhooks, or built-in 1%→100% canary rollbacks without maintaining Cloudflare Workers + Containers + external Postgres glue.
- **Watch out for:** one region today and metered app egress beyond plan allowances (10 GiB Free, 100 GiB Hobby, 500 GiB Pro, 2,000 GiB Scale). Cloudflare Workers is unmatched when you need 300+ global edge PoPs, sub-10ms JS isolate starts, and zero egress fees.

### Google Cloud Run

Fully managed serverless containers supporting arbitrary Linux Dockerfiles up to 60-minute request timeouts inside Google Cloud.

- **Better than Cloudflare Workers when:** you need standard containers scaled to zero inside an existing GCP VPC with BigQuery, Pub/Sub, and IAM.

### Fly.io

Global Firecracker microVM hosting that runs full Docker images close to users across 30+ regions.

- **Better than Cloudflare Workers when:** you want full Linux containers deployed regionally around the world with persistent NVMe volumes and private WireGuard networking.

### Railway

Usage-based managed cloud ($5/month Hobby minimum with $5 usage) built for fast full-stack deployments and managed databases.

- **Better than Cloudflare Workers when:** you want zero edge-runtime constraints and a visual dashboard for Express/FastAPI + Postgres + Redis.

### Render

Fixed-price PaaS for standard web services, background workers, crons, and managed Postgres starting at $7/month.

- **Better than Cloudflare Workers when:** you want predictable per-instance monthly bills and zero refactoring for Node/Python/Ruby/Go apps.

### Vercel

Serverless functions alongside a frontend, with Fluid Compute billing active
CPU time plus provisioned memory. Hobby is free for personal or non-commercial use. Pro is
$20 a month with $20 of usage included. A Node.js or Python function can run
for 300 seconds by default, and up to 800 seconds on Pro.

- **Better than Cloudflare Workers when:** your app is a Next.js or other
  frontend project and you want its functions deployed with it, on the full
  Node.js or Python runtime.

### AWS Lambda

Functions that run on AWS and connect to the rest of it: API Gateway, SQS,
S3 events and DynamoDB. The monthly free tier covers 1 million requests and
400,000 GB-seconds. After that, Lambda charges $0.20 per million requests and
$0.0000166667 per GB-second on x86.

- **Better than Cloudflare Workers when:** your data and other services
  already live in AWS.

### Deno Deploy (shutting down)

Deno's serverless platform for JavaScript and TypeScript, with a free plan of
1 million requests a month and Pro at $20 a month. The Deno team announced on
October 9, 2026 that it is joining Cloudflare, and Deno Deploy will be shut
down in April 2027, so it is not a place to move a new app.

## How to choose

- **Edge logic in 300+ locations with zero egress fees:** stay on Cloudflare Workers.
- **Containers that scale to zero inside Google Cloud:** Google Cloud Run.
- **Full Docker images in many regions:** Fly.io.
- **A Next.js or other frontend with its functions:** Vercel.
- **Functions wired into other AWS services:** AWS Lambda.
- **A dashboard for an app plus Postgres and Redis:** Railway.
- **A fixed monthly price per instance:** Render.
- **Full Python, Node or Go apps and Postgres, billed only while they run, with
  automatic rollback:** Gregale.

## Moving from Cloudflare Workers to Gregale

If your Worker only serves static assets, [move just the static site to a Gregale preview](/docs/migrate-cloudflare-workers-static-site) without changing DNS.

A Worker's fetch handler becomes an ordinary Node, Python or Go HTTP
server listening on `PORT`. From that app's directory:

```bash
gregale deploy --dry-run
gregale deploy --name my-api
gregale add postgres --app my-api --region <region>   # in place of D1 or Hyperdrive
```

## Full side-by-side comparison

- [Gregale vs Cloudflare Workers](/vs/cloudflare-workers)
- [Deno Deploy sunset (April 2027): Workers vs container PaaS](/articles/deno-deploy-shutdown-april-2027-alternatives)
- [Container compatibility docs](/docs/container-compatibility)

## Sources

Checked against each vendor's own pages on November 26, 2026, and Vercel, AWS
Lambda, Deno Deploy and the Fly.io free plan on December 6, 2026:
[Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Cloudflare Containers pricing](https://developers.cloudflare.com/containers/pricing/),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Vercel pricing](https://vercel.com/pricing),
[Vercel function limits](https://vercel.com/docs/functions/limitations),
[Vercel terms](https://vercel.com/legal/terms),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/),
[Railway pricing](https://railway.com/pricing),
[Render pricing](https://render.com/pricing),
[Deno Deploy pricing](https://deno.com/deploy/pricing),
[Deno is joining Cloudflare](https://deno.com/blog/cloudflare),
[Gregale pricing](/pricing).

If a native package such as sharp is what pushes you off Workers, see [Cloudflare Workers vs Containers for native dependencies](/articles/cloudflare-workers-vs-containers-native-dependencies); for a TypeScript API with Postgres, [Railway vs Cloudflare Workers](/articles/railway-vs-cloudflare-workers-typescript-api) compares CPU, connection pooling and cost.
