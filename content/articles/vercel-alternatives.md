**The best Vercel alternative depends on which half of the app is the problem. For the
frontend, pick Netlify (same Git-and-preview workflow, no charge per developer) or
Cloudflare Workers (billed by CPU time). For a backend with a database and background
jobs, pick Render for fixed prices, Railway for usage billing, or Gregale if it sits idle
most of the day. You can also keep the frontend on Vercel and move only the backend. For
most teams that is the smaller job.**

| What pushed you to look                                      | Start with                                                                                                      |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| The API, worker and database don't fit in functions          | [Keep the frontend, move the backend](#keep-the-frontend-on-vercel-and-move-the-backend)                        |
| $20 a month for every developer who deploys                  | [Netlify](#netlify) for the site, [Render](#render), [Railway](#railway) or [Gregale](#gregale) for the backend |
| You want fixed prices for a web service, worker and Postgres | [Render](#render) or [DigitalOcean App Platform](#digitalocean-app-platform)                                    |
| Functions that spend their time waiting on other APIs        | [Cloudflare Workers](#cloudflare-workers)                                                                       |
| Servers close to users on several continents                 | [Fly.io](#flyio) or [Google Cloud Run](#google-cloud-run)                                                       |
| Everything has to run in your own cloud account              | [Northflank](#northflank)                                                                                       |
| A backend that costs nothing while nobody uses it            | [Gregale](#gregale) or [Google Cloud Run](#google-cloud-run)                                                    |
| A commercial project outgrew the Hobby plan                  | Vercel Pro at $20 is often the right answer; see [when to stay](#when-to-stay-on-vercel)                        |

_Gregale publishes this page. Each entry says where that platform is the
better choice, and every price names its vendor and comes from that vendor's
own pricing page or docs, checked on December 25, 2026; the team prices on January 1, 2027._

## Signs you have outgrown Vercel

- **A request runs into the time limit.** Functions stop after 300 seconds on Hobby.
  Pro allows 800 seconds, or 1,800 in beta.
  [Vercel function timeout](/articles/vercel-function-timeout-limit) lists the limit for
  each plan.
- **Uploads fail with a 413.** A function takes request bodies up to 4.5 MB, or 20 MiB in a
  public beta that needs 4 GB of function memory.
  [Send large files straight to storage](/articles/fix-vercel-function-payload-too-large)
  before you change hosts for this.
- **You need a process that never stops.** A queue consumer or a bot has no request to
  answer. Vercel now has Daemons for this, in public beta.
- **The bill grows with the team.** Pro includes one seat that can deploy, and each extra
  developer is $20 a month. If Auto Approval is on, a new commit author can add a paid
  seat without anyone clicking.
- **The database comes from another company.** Postgres on Vercel is a Marketplace
  integration with its own price and its own limits.

### When to stay on Vercel

Stay if the product is mostly a Next.js frontend. Vercel runs every Next.js feature with
no setup, caches pages around the world, and gives designers previews they can comment
on. Viewers are free, so a team with two people who deploy pays $40 a month. Look at the
newer parts before you leave, too: Workflows run steps that wait for days, WebSockets work
on Fluid compute until the function's time limit, and a container runtime is in beta on
every plan.

## Keep the frontend on Vercel and move the backend

This is the usual first step, because pages, previews and domains stay as they are:

1. **Pick one route that hurts:** the slow export, the upload or the AI call. Move that
   one first.
2. **Run it as a normal server** on the new host, with its database next to it. For
   Python, [FastAPI next to a Next.js site on Vercel](/articles/connect-vercel-preview-to-backend-pr#production-one-fixed-address)
   has the full example.
3. **Send the traffic there.** A rewrite in `next.config.js` keeps the address the browser
   sees, so cookies and CORS don't change:

   ```js
   // next.config.js
   module.exports = {
     async rewrites() {
       return [
         { source: '/api/reports/:path*', destination: 'https://api.example.com/reports/:path*' },
       ];
     },
   };
   ```

   A rewrite has a time limit of its own, 120 seconds on Vercel. A slower route needs
   [one of these two ways around it](#what-we-measured-when-we-split-a-nextjs-app).

4. **Put the backend near your functions.** Vercel functions run in Washington, D.C.
   (`iad1`) unless you change the region, and server components call your API from there.
5. **Give previews a backend.** Otherwise each preview writes to production data.
   [Connect each Vercel preview to the matching backend](/articles/connect-vercel-preview-to-backend-pr)
   shows one way.

Calls between the two hosts cross the public internet, so check a token on every request.

### What we measured when we split a Next.js app

On December 29, 2026 we deployed a small Next.js 16.5 app to Gregale, our platform, and ran a
second copy of it on our own computer as the frontend, with `/api` rewritten to the first one.
We didn't deploy the frontend to Vercel; its limits below are from its docs.

| What we tried                    | Straight to the backend               | Through the rewrite                           | Vercel's own limit                 |
| -------------------------------- | ------------------------------------- | --------------------------------------------- | ---------------------------------- |
| Sign-in cookie from the API      | Set for the backend's address         | Set for the frontend's address, and sent back |                                    |
| A stream with one line a second  | Arrives line by line                  | Arrives line by line                          |                                    |
| A 10 MB upload                   | 200                                   | 200                                           | 4.5 MB in a function               |
| A 50 MB upload                   | 200, in 32 seconds                    | Not tried                                     | 4.5 MB in a function               |
| An export that takes 130 seconds | 200                                   | **500 after 30 seconds**, from `next start`   | 120 seconds for a rewrite          |
| An export that takes 330 seconds | 200, with the limit set to 15 minutes | Not tried                                     | 300 seconds in a function on Hobby |

**The slow export is the trap.** People move it because a function is too short for it, put a
rewrite in front, and it fails again, because the frontend stops waiting. Two ways around it:

- **Start the work and ask for the result.** The first call answers at once with an ID, and the
  page asks for the file every few seconds. No limit applies, and a closed tab doesn't matter.
- **Call the backend's own address** for that one route, such as `api.example.com`, and set CORS
  for it.

The app itself moved without a code change. It went live in 96 seconds, build included, and used
92 MB of its 512 MB. What we lost was the CDN: from Istanbul, the page took between 0.8 and 1.0
seconds from the server near Montreal.

## What the same app costs a team of five

A Next.js app, one worker and Postgres, 512 MB for each process, with five developers who
all deploy:

| Host    | How it adds up                                                                                                                 | A month                          |
| ------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| Vercel  | 5 seats at $20, with $20 of usage included; a 1 GiB Daemon uses $15.48 of memory                                               | $100, and a Marketplace database |
| Render  | Pro workspace at $25 with unlimited members, 2 instances at $7, Postgres at $6                                                 | $45 and storage                  |
| Railway | Pro at $20 with unlimited seats and $20 of usage; two processes use $10 of memory, then CPU and Postgres                       | $20 while usage stays under $20  |
| Gregale | Pro holds 50 people, both processes all month, and a database awake up to about 10 hours a day; Scale has one that never rests | $30, or $99                      |

Seats are the biggest line for Vercel here, and that flips for one developer: a single Pro
seat is $20, and the usage credit covers a small app. Two more things change the order. On
Fly.io the fourth person means the Team plan, $250 a month with $150 of usage in it. And
on Gregale the database decides: if the worker asks it for jobs all day and night, plan with
Scale, or start the worker from a request or a cron and stay on Pro.
[Render or Vercel for a worker next to Next.js](/articles/render-vs-vercel-nextjs-background-worker)
does the sum for the worker alone.

## Vercel alternatives in 2026 at a glance

| Platform                      | Good for                       | Free option                                                                 | Lowest paid option                                                        | Charge per developer                              | Always-on processes                                   |
| ----------------------------- | ------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------- |
| **Vercel**                    | Next.js frontends              | Hobby, for personal or non-commercial use                                   | Vercel Pro: $20 a month with $20 of usage                                 | $20 for each one who deploys                      | Daemons, in public beta                               |
| **Netlify**                   | Any frontend framework         | Netlify Free: 300 credits a month; a project pauses at the limit            | Netlify Personal: $9 a month with 1,000 credits                           | None on Pro ($20 a month)                         | Netlify Server, in early access until January 7, 2027 |
| **Cloudflare Workers**        | Edge code and static files     | Workers Free: 100,000 requests a day, 10 ms of CPU each                     | Workers Paid: $5 a month with 10 million requests and 30 million CPU ms   | None listed                                       | Containers and Durable Objects                        |
| **Render**                    | Full stack at fixed prices     | Free web services (512 MB) that spin down after 15 minutes idle             | Render: $7 a month, 512 MB, always on                                     | None on Pro ($25 a month)                         | Background workers                                    |
| **Railway**                   | Several services and databases | Railway Free: $5 of usage a month                                           | Railway Hobby: $5 a month, including $5 of usage                          | None on Pro ($20 a month)                         | Any service                                           |
| **Gregale**                   | Backends that are often idle   | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month                 | Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | None: 10 people on Hobby, 50 on Pro, 200 on Scale | Worker services                                       |
| **Fly.io**                    | Several regions                | Fly.io Free plan: up to 3 Machines; $5 of usage a month once you add a card | Fly.io shared-cpu-1x Machine: $2.19 a month with 256 MB                   | None for up to 3 users, then Team, $250 a month   | Machines                                              |
| **Google Cloud Run**          | Containers in Google Cloud     | 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month    | No plan: pay per use                                                      | None                                              | Worker pools                                          |
| **Northflank**                | Your own cloud account         | Northflank Sandbox: 2 services, 2 jobs and 1 database, always on            | Northflank 0.5 vCPU / 1 GB plan: $12 a month                              | None                                              | Any service                                           |
| **DigitalOcean App Platform** | Simple sites and APIs          | Static sites only (up to 3 apps)                                            | DigitalOcean service: $5 a month, 1 shared vCPU, 512 MiB                  | None listed                                       | Workers                                               |

## Hosts for the frontend

### Netlify

The nearest thing to Vercel: connect Git, get a deploy preview for each pull request, and
serve the site from a CDN with functions behind it. Netlify Pro starts at $20 a month and
doesn't charge for members. Usage comes out of credits: 15 for a production deploy, 20 for
each GB of traffic, 2 for 10,000 requests and 10 for a GB-hour of compute. The Free plan
stops at 300 credits and pauses the project until the next month.

- **Better than Vercel when:** several people deploy, or the site isn't Next.js.
- **Watch out for:** functions end after 60 seconds, background functions after 15
  minutes. [Can Netlify host a backend?](/vs/netlify) covers its
  new Server runtime. The Next.js docs list Netlify's integration as unverified for now.

### Cloudflare Workers

Your code runs on Cloudflare's network and is billed for CPU time. Waiting for a database
or an AI model is free, and so are requests for static files. The $5 plan includes 10
million requests and 30 million CPU milliseconds, then costs $0.30 per million requests
and $0.02 per million milliseconds.

- **Better than Vercel when:** traffic is high, pages are light, and functions mostly
  wait.
- **Watch out for:** Workers aren't a Node.js server. Next.js runs through an adapter, so
  test each feature you use. Postgres comes from somewhere else.

## Hosts for the backend or the whole app

### Render

Web services, background workers, cron jobs and Postgres on one bill with fixed prices. A
service with 512 MB is $7 a month, workers cost the same, and Postgres starts at $6 plus
$0.30 per GB of storage. Static sites are free. A Next.js app runs as a normal Node.js
service.

- **Better than Vercel when:** the backend is always busy and you want a bill you can
  predict.
- **Watch out for:** traffic past 25 GB a month on Pro costs $0.15 per GB, and paid
  services bill all night.

### Railway

You put services and databases on a canvas, and Railway connects them. It bills for the
memory and CPU they use: about $10 per GB and $20 per vCPU a month. Pro is $20 a month
with that much usage included.

- **Better than Vercel when:** the app is several containers with Redis, MySQL or MongoDB
  beside them.
- **Watch out for:** a service bills while it is up, even with no visitors, unless you
  turn on Serverless.

### Gregale

A backend host for small teams. It runs Next.js as a Node.js server, and APIs in Node,
Python, Go or any Dockerfile, each in its own Firecracker microVM. Managed PostgreSQL,
crons, WebSockets on Hobby and up, and a preview environment for every pull request come
with it. A release starts with 1% of traffic, moves to 10%, 50% and 100%, and rolls back
on its own if 5xx errors rise (in beta).

- **Pricing:** Hobby $10, Pro $30 and Scale $99 a month, the same for one developer or for all five. Pro
  covers 25 apps with 1 GB each and 1,000 GB-RAM-hours, and keeps a database awake about 10 hours a
  day. Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month.
- **Better than Vercel when:** the backend is the product, it is quiet for much of the
  day, and several people or coding agents deploy it.
- **Watch out for:** there is one region, near Montreal, and no global cache for pages. A
  site that lives from static pages and worldwide visitors belongs on Vercel, Netlify or
  Cloudflare. A request can last 1 minute on Hobby, 5 on Pro and 15 on Scale.

### Fly.io

Runs your container as a small virtual machine near your users, with disks if you need
them. A Machine with 256 MB is $2.19 a month and can stop while idle. Fly.io is
[closing 11 of its 17 regions](/articles/flyio-alternatives#if-your-flyio-region-is-closing)
by the end of March 2027, which leaves six in North America, Europe and Asia.

- **Better than Vercel when:** you hold WebSockets open or keep state in memory, on more
  than one continent.
- **Watch out for:** you look after a Dockerfile, a `fly.toml` and your own scaling.

### Google Cloud Run

Runs any container per request, for up to 60 minutes, and scales to zero. The monthly
allowance is generous for a small API.

- **Better than Vercel when:** your data is already in Google Cloud.
- **Watch out for:** the database, build pipeline and permissions are separate products.
  [Cloud Run alternatives](/articles/cloud-run-alternatives) goes through them.

### Northflank

Services, jobs and databases on Northflank's cloud or in your own AWS, Google Cloud or
Azure account, with preview environments and no charge for members.

- **Better than Vercel when:** a customer or an auditor wants the app in your account.
- **Watch out for:** more settings to learn, and even the free Sandbox asks for a payment
  method.

### DigitalOcean App Platform

Static sites are free for up to three apps, a container is $5 a month, and a development
database is $7.

- **Better than Vercel when:** the app is simple and the price should never move.
- **Watch out for:** autoscaling needs a dedicated-CPU plan.

## Running Next.js somewhere else

You can. The Next.js docs say a Node.js server or a Docker container supports all Next.js
features, and `next/image` works with no setup under `next start`. Four things that Vercel
did for you become yours:

- **A CDN.** Without one, every visitor loads pages from the server's region. In
  [our test](#what-we-measured-when-we-split-a-nextjs-app) that was up to a second from Istanbul to Montreal.
- **The cache, once you run two copies.** Regenerated pages are stored on the local disk
  of one instance. With several, configure a shared cache.
- **One key for Server Functions.** Every instance must use the same encryption key, or
  you get "Failed to find Server Action" errors after a deploy.
- **Crons, Blob and environment variables.** `vercel.json` crons need a new home, and
  files move to any S3-compatible bucket.

[Host Next.js with Postgres outside Vercel](/articles/host-nextjs-postgres-outside-vercel)
goes through the build and its size.

## Moving a backend from Vercel to Gregale

From the app's repository, copy the variables, remove the ones Vercel adds, and deploy:

```bash
vercel env pull vercel.env --environment=production
grep -v -E '^VERCEL' vercel.env > gregale.env
gregale deploy --dry-run
gregale deploy --name my-api --secrets-file gregale.env
rm vercel.env gregale.env
gregale add postgres --app my-api
```

The dry run shows what Gregale detected before anything is built.
[Migrate from Vercel](/docs/migrate-from-vercel) maps crons, Blob and Postgres one by one,
[Deploy Next.js](/docs/deploy-nextjs) covers the frontend, and
[Gregale vs Vercel](/vs/vercel) compares the two in detail.

## Sources

Checked against each vendor's own pages on December 25, 2026:
[Vercel pricing](https://vercel.com/pricing),
[Vercel Pro plan and seats](https://vercel.com/docs/plans/pro-plan),
[Vercel terms for the Hobby plan](https://vercel.com/legal/terms),
[Vercel function limits](https://vercel.com/docs/functions/limitations),
[Vercel's limit for proxied requests](https://vercel.com/docs/limits) (checked on December 29),
[Deploying Next.js](https://nextjs.org/docs/app/getting-started/deploying),
[Self-hosting Next.js](https://nextjs.org/docs/app/guides/self-hosting),
[Netlify pricing](https://www.netlify.com/pricing/),
[Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Render pricing](https://render.com/pricing),
[Railway pricing](https://railway.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Google Cloud Run pricing](https://cloud.google.com/run/pricing),
[Northflank pricing](https://northflank.com/pricing),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Gregale pricing](/pricing).
