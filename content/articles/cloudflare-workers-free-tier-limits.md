**Yes, Cloudflare Workers is free to start: the Workers Free plan allows
100,000 requests a day, 10 milliseconds of CPU time per request and 128 MB
of memory per isolate. Time spent waiting on `fetch()`, KV or a database
doesn’t count as CPU time, and requests for static assets are free and
unlimited.** After the 100,000th request of the day, a Worker returns Error
1027 until midnight UTC. Workers Paid costs $5 a month and includes 10 million
requests and 30 million CPU milliseconds.

_Gregale publishes this page. Cloudflare’s limits and prices come from its
own docs, checked on December 3, 2026:
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/),
[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
and [spending limits](https://developers.cloudflare.com/workers/platform/spend-management/).
Gregale’s come from its [plans page](/docs/plans)._

## Workers Free vs Workers Paid

|                           | Workers Free       | Workers Paid ($5 a month minimum)                   |
| ------------------------- | ------------------ | --------------------------------------------------- |
| Requests                  | 100,000 a day      | 10 million a month included, then $0.30 per million |
| CPU time per request      | 10 ms              | 30 seconds by default, up to 5 minutes              |
| CPU time per month        | No charge          | 30 million ms included, then $0.02 per million ms   |
| Memory                    | 128 MB per isolate | 128 MB per isolate                                  |
| Subrequests per request   | 50                 | 10,000                                              |
| Cron Triggers per account | 5                  | 1,000                                               |
| Workers per account       | 100                | 500                                                 |
| Static asset requests     | Free, no limit     | Free, no limit                                      |
| Data transfer             | No egress charges  | No egress charges                                   |

There’s no wall-clock limit on an HTTP request on either plan: a Worker can
keep working as long as the client stays connected. Cron Triggers and queue
consumers stop after 15 minutes.

The free plan also covers Cloudflare’s storage products, with daily limits:

| Product         | Free plan                                                  |
| --------------- | ---------------------------------------------------------- |
| Workers KV      | 100,000 reads and 1,000 writes a day, 1 GB stored          |
| D1 (SQLite)     | 5 million rows read and 100,000 written a day, 5 GB stored |
| Durable Objects | Available with the SQLite storage backend only             |
| Containers      | Not available; they need Workers Paid                      |

## What 10 ms of CPU covers

CPU time counts only the time your code is running, not the time it waits.
Cloudflare says the average Worker uses about 2.2 ms per request, while
authentication, server-side rendering and parsing large payloads typically
take 10 to 20 ms. So a Worker that proxies requests, checks a token or reads
from KV fits in 10 ms; one that renders pages or crunches data often doesn’t.

Each isolate has some slack for a request that occasionally runs over. A
Worker that goes over consistently is stopped.

## What happens when you hit a limit

- **100,000 requests in a day:** the Worker returns Error 1027 until midnight
  UTC. A route can be set to fail open instead, so requests skip the Worker
  and go to your origin as if no Worker were configured.
- **CPU time:** the request fails with Error 1102, `Worker exceeded resource
limits`. The dashboard lists it as `Exceeded CPU Time Limits`.
- **Memory:** also Error 1102. Requests in progress finish, and new ones go to
  a fresh isolate.
- **Startup:** a Worker must run its top-level code within 1 second, or the
  deploy is rejected with error 10021.

## Is Workers Paid expensive?

Rarely. Cloudflare’s own examples: 15 million requests a month at 7 ms of CPU
each come to $8, and 100 million requests to $45.40. There are no charges for
data transfer. What catches people out:

- **The spending limit covers only Workers requests and CPU.** KV, R2,
  Durable Objects and Containers bill separately, and the $5 fee is always
  due.
- **It applies to the whole account.** A test Worker that reaches the limit
  stops the production Workers in the same account.
- **Cached responses still count.** With Workers Caching on, a request served
  from the cache is billed as a request, though it uses no CPU time.

## When Workers is the right choice

- **Logic close to users:** redirects, auth checks, A/B tests and API
  proxies, run across Cloudflare’s network.
- **Mostly static sites with a little code:** static asset requests are free
  and unlimited.
- **APIs that mostly wait on other services:** waiting doesn’t count as CPU
  time, so 10 ms goes a long way.
- **Traffic that moves a lot of data:** there are no egress charges.

## Where Gregale fits

Workers runs code in V8 isolates: JavaScript and TypeScript, plus Python and
Rust through WebAssembly. Gregale
runs a whole app in its own microVM: Node, Bun, Python, Go or any Docker
image, with the plan’s RAM and no per-request CPU cap.

The Free plan runs 1 app with 256 MB and 20 GB-RAM-hours a month, and
requests can take up to 30 seconds. That suits a backend that needs more than
10 ms of CPU or 128 MB of memory, a Python library with native code, or a
framework that doesn’t run in an isolate. Hobby is $10 a month for 5 apps with
512 MB each and 200 GB-RAM-hours.

For small, fast code at the edge, Workers Free gives you far more requests
than Gregale Free gives you running time. Keep that on Workers, and see
[Cloudflare Workers alternatives](/articles/cloudflare-workers-alternatives)
or [a Cloudflare Worker in front of a FastAPI backend](/articles/cloudflare-worker-proxy-fastapi)
for splitting the work.

## What we verified

Cloudflare’s limits, prices and examples come from its Workers docs on
December 3, 2026. We didn’t load-test Workers for this page. Gregale’s plans
and limits are from its plans page on the same date.
