**Yes, Netlify can host a backend if it is written in JavaScript, TypeScript or Go. Small
APIs, webhooks and scheduled jobs run on Netlify Functions, for up to 60 seconds a request.
An Express, Fastify, Hono or Koa app runs on Netlify Server, with WebSockets and requests of
up to 30 minutes. Netlify can't run a Python or PHP backend or a Docker image. For those,
keep the site on Netlify and point `/api` at another host.**

| Your backend                                     | On Netlify? | How                                                                                      |
| ------------------------------------------------ | ----------- | ---------------------------------------------------------------------------------------- |
| REST or JSON API in TypeScript or JavaScript     | Yes         | [Functions](#deploy-an-api-with-netlify-functions)                                       |
| An existing Express, Fastify, Hono or Koa server | Yes         | [Netlify Server](#run-an-express-server-on-netlify), GA on January 7, 2027               |
| Go                                               | Yes         | Functions written in Go                                                                  |
| Server code of Next.js, Nuxt or SvelteKit        | Yes         | Functions, through the framework's adapter                                               |
| Server code of Astro or TanStack Start           | Yes         | Functions, or Netlify Server with one setting                                            |
| WebSockets, Socket.IO or a chat                  | Yes         | Netlify Server; functions can't hold a connection open                                   |
| A job of up to 15 minutes                        | Yes         | A background function                                                                    |
| Postgres                                         | Yes         | Netlify Database, on the credit-based plans                                              |
| Python: FastAPI, Django, Flask                   | No          | [Another host behind a rewrite](#keep-the-site-on-netlify-and-run-the-backend-elsewhere) |
| PHP: Laravel, WordPress                          | No          | The same                                                                                 |
| A Docker image                                   | No          | The same                                                                                 |

_Gregale publishes this page. Netlify's runtimes, limits and prices come from its own docs
and pricing page, checked on December 25, 2026. We didn't deploy to Netlify for it._

Python and PHP do appear in Netlify's docs, which confuses people. They are in the build
image, so a build script can use them. Nothing runs them when a request comes in.

## Functions or Netlify Server?

Start with functions. Move to Netlify Server when you need an open connection, a request
longer than 60 seconds, something kept in memory between requests, or a Node.js app you
don't want to split up.

|                         | Netlify Functions                               | Netlify Server                                                    |
| ----------------------- | ----------------------------------------------- | ----------------------------------------------------------------- |
| Languages               | TypeScript, JavaScript, Go                      | Node.js                                                           |
| Longest request         | 60 seconds                                      | 30 minutes, 2 hours on Pro; headers must go out within 20 seconds |
| Longest background work | 15 minutes in a background function             | Not tied to the request; an instance is replaced after 8 hours    |
| Schedules               | Yes, 30 seconds a run                           | Use a scheduled function                                          |
| Requests at once        | One per instance                                | 32, 64 or 128 per instance, by size                               |
| WebSockets              | No                                              | Yes, a couple of hundred per instance                             |
| Memory                  | 1 GB by default, up to 4 GB on credit-based Pro | 1 GB on every plan, 2 or 4 GB on Pro                              |
| Payload                 | 6 MB, or 20 MB when streamed                    | No such limit in its docs                                         |
| Instances               | As many as traffic needs                        | 1 on Free and Personal, up to 3 on Pro                            |
| When idle               | Nothing runs                                    | Stops after 5 minutes without a request                           |
| Credits                 | 10 per GB-hour while a request runs             | 3 per GB-hour of memory for as long as an instance runs           |

Two Server details bite people. A database connection with no traffic for 60 seconds is
closed, so set your pool's idle timeout below that. And with every instance full, new
requests get a 429.

## Deploy an API with Netlify Functions

Put a file in `netlify/functions`, give it a path and push:

```ts
// netlify/functions/health.mts
import type { Config } from '@netlify/functions';

export default async (req: Request) => {
  return Response.json({ ok: true, method: req.method });
};

export const config: Config = { path: '/api/health' };
```

Each function scales by itself and costs nothing between requests. An existing Express app
is better off on Netlify Server than cut into functions.

## Run an Express server on Netlify

A project has one server, and its entry file is `netlify/server/index.ts`:

```ts
// netlify/server/index.ts
import express from 'express';

const app = express();
app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.listen(process.env.PORT);
```

Static files, redirects and functions answer first, and the server gets every other request.
A deploy goes live only after the new server has started, so a crash at startup doesn't take
the site down. It is still in Early Access, and Netlify says APIs and behavior may change
until January 7, 2027.

## Does Netlify have a database?

Yes. Netlify Database is managed Postgres, with a branch for each Deploy Preview and
migrations that Netlify applies for you. It needs a credit-based plan, and its
compute draws on the same credits as your functions. Storage is free for now, and Netlify promises notice before that
changes. MySQL, MongoDB and Redis come from another company.

## What a backend costs on Netlify

|         | Free                      | Personal                        | Pro                                     |
| ------- | ------------------------- | ------------------------------- | --------------------------------------- |
| Price   | $0                        | $9 a month                      | $20 a month, unlimited members          |
| Credits | 300 a month, a hard limit | 1,000 a month; 500 more cost $5 | From 3,000 a month; 1,500 more cost $10 |

Everything draws on the same credits: 15 for each production deploy, 20 for each GB of
traffic, 2 for 10,000 requests and 10 for a GB-hour of function compute. In practice:

- **An API on functions** that is busy for 10 hours in total, at 1 GB, uses 100 credits.
  That fits Free with 13 deploys to spare.
- **A server that never sleeps,** at 1 GB, uses 3 credits an hour, or 2,190 a month. That
  takes Pro.
- **A server on Free** can be awake for 100 hours at most, and every deploy takes 5 of them.

Accounts created on or after December 16, 2026 pay for Server now. Older accounts start
paying on January 7, 2027. When Free runs out, Netlify pauses every project on the account
until next month. The site goes down with the API, so a public product belongs on a paid
plan.

## When Netlify is the wrong place for the backend

- It's written in Python, PHP, Ruby, Java or Rust, or it ships as a Docker image.
- It needs a worker that reads a queue around the clock. Server instances stop when idle.
- It needs more than 4 GB of memory, or more than 3 instances of a server.
- The API is the product, and you don't want one credit balance to pause both API and site.

## Keep the site on Netlify and run the backend elsewhere

You don't have to move the site. A rewrite lets the browser call the backend under your own
domain, so there is no CORS to set up. In `netlify.toml`:

```toml
[[redirects]]
  from = "/api/*"
  to = "https://my-api.gregale.app/api/:splat"
  status = 200
```

Netlify's CDN fetches `/api/...` from the backend and may cache responses that carry `ETag`
or `Last-Modified`. Send `Cache-Control: no-store` on anything private. Netlify ends a
proxied request after 26 seconds, so slow work should answer first and finish in the
background.

Any host that runs a server works here. Render and Railway keep it running all month;
[Render or Netlify for a site with a background job](/articles/render-vs-netlify-site-with-background-job)
compares the prices. If the backend is quiet most of the day, Gregale is built for that. It
runs Python, PHP, Go, Node.js or a Docker image in its own microVM, with guides for
[FastAPI](/docs/deploy-fastapi), [Flask](/docs/deploy-flask),
[Django](/docs/deploy-django), [Laravel](/docs/deploy-laravel) and [Go](/docs/deploy-go):

```bash
gregale deploy --dry-run
gregale deploy --name my-api
```

The Free plan runs 1 app with 256 MB and 20 GB-RAM-hours a month, and requests can take
up to 30 seconds. It is HTTP only. An app parks after 1 minute idle, uses no memory while parked, and the
next request restores it from a snapshot in 50 to 83 ms in
[our measurements](/articles/cold-start-times-by-language).
Hobby, at $10 a month, adds WebSockets, per-minute crons and a managed Postgres database, with 5 apps of 512 MB each and 200 GB-RAM-hours.
Gregale runs in one region, near Montreal, so each API call from a faraway visitor
makes that trip.

If your backend is Node.js, try Netlify first. One platform and one bill is simpler than
two. [Gregale vs Netlify](/vs/netlify) compares them topic by topic.

## Sources

Checked on December 25, 2026:
[Netlify Functions](https://docs.netlify.com/build/functions/overview/),
[function configuration](https://docs.netlify.com/build/functions/configuration/),
[background functions](https://docs.netlify.com/build/functions/background-functions/),
[Netlify Server](https://docs.netlify.com/build/server/),
[Netlify Server limits](https://docs.netlify.com/build/server/limits/),
[software at build time](https://docs.netlify.com/build/configure-builds/available-software-at-build-time/),
[Netlify Database](https://docs.netlify.com/build/data-and-storage/netlify-database/),
[how credits work](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/),
[Netlify pricing](https://www.netlify.com/pricing/),
[rewrites and proxies](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/),
[Gregale plans](/docs/plans).
