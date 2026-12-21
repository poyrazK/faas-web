**For a small TypeScript API with Postgres, Cloudflare Workers and Railway
both start at $5 a month, so price rarely decides it. What decides it is
how the API spends CPU and connections. In our tests, a bcrypt login hash
took 68 ms of CPU in workerd, above the Workers Free plan's 10 ms limit,
and a Worker can't keep a Postgres pool between requests. Railway runs an
ordinary Node process that holds a pool, at a measured 41 MB idle.**

| Same API, measured on 20 December 2026                | Result                               |
| ----------------------------------------------------- | ------------------------------------ |
| bcryptjs, cost 10, in local workerd                   | 68 ms median per hash                |
| Web Crypto PBKDF2-SHA256, 100,000 iterations          | 7 ms                                 |
| Web Crypto PBKDF2-SHA256, 600,000 iterations          | 46 ms median                         |
| `pg` 8 in workerd with `nodejs_compat`                | Works; bundle 228.14 KiB             |
| Node server CPU per request, pooled                   | 0.485 ms                             |
| Node server CPU per request, new connection each time | 1.172 ms                             |
| Idle Node HTTP server                                 | 40.8 MB resident, 149 ms CPU an hour |

## What we saw

We ran the same handlers in `wrangler dev` 4.176.0, which uses workerd,
and in Node 26 on an M3 Pro laptop, against a local Postgres 17.

- **Password hashing:** bcryptjs at cost 10 took 62 to 78 ms per hash in
  workerd, close to the 69 ms it used in Node. Web Crypto's PBKDF2 runs as
  native code: 7 ms at 100,000 iterations and a median of 46 ms at 600,000.
- **Postgres:** the `pg` driver connected from workerd in 21 ms the first
  time and 2 to 3 ms after that on localhost; queries took 1 ms or less.
  Over the internet, each new connection adds TCP and TLS round trips.
- **Connection cost:** in Node, opening a new connection for every
  request used 1.172 ms of server CPU against 0.485 ms with a pool, 2.4
  times as much before any network wait.

## Why the runtimes differ

### A Worker is billed and capped on CPU per request

Workers Paid includes 30 million CPU-milliseconds a month and then charges
$0.02 per million. CPU time per request defaults to 30 seconds and can be
raised to 5 minutes; the Free plan allows 10 ms. At 68 ms a login, 1 million
logins use 68 million CPU-ms, which is $0.76 over the allowance. Price is
fine; the Free plan limit is not.

### A Worker has no process to hold a pool

Each request runs in an isolate that can be discarded, so a `pg.Pool` in
module scope isn't a dependable pool. Cloudflare's
[Hyperdrive](https://developers.cloudflare.com/hyperdrive/), included
with Workers, keeps pooled connections near your database instead. On
Railway, the API and the Postgres template share a private network, and a
pool lives as long as the process.

### Memory and native code

A Worker isolate gets 128 MB, and packages with native binaries don't load:
sharp failed in our [Workers vs Containers test](/articles/cloudflare-workers-vs-containers-native-dependencies).
On Railway the process gets the memory it uses, billed at $10 per GB a month.

## Cost for one API

Checked 20 December 2026, against Cloudflare's [Workers
pricing](https://developers.cloudflare.com/workers/platform/pricing/) and
[limits](https://developers.cloudflare.com/workers/platform/limits/) and
Railway's [plans](https://docs.railway.com/reference/pricing/plans).

| Item            | Cloudflare Workers Paid                              | Railway Hobby                                     |
| --------------- | ---------------------------------------------------- | ------------------------------------------------- |
| Monthly minimum | $5                                                   | $5, which includes $5 of usage                    |
| Included        | 10 million requests, 30 million CPU-ms               | The $5 of usage                                   |
| Beyond that     | $0.30 per million requests, $0.02 per million CPU-ms | $10 per GB of memory, $20 per vCPU, a month       |
| Memory          | 128 MB per isolate                                   | What the process uses                             |
| CPU per request | 30 s default, 5 min maximum                          | No per-request limit                              |
| Egress          | No charge                                            | $0.05 per GB                                      |
| Postgres        | An external database, pooled through Hyperdrive      | Postgres template in the project, private network |

Take 2.8 million API requests and 200,000 logins a month. On Workers, at
about 2 ms per API request, that's 19.2 million CPU-ms and 3 million
requests, inside the $5. On Railway, at our measured Node figures, the API
uses about 4.2 vCPU-hours ($0.12) and 41 MB of memory ($0.41), plus the
Postgres service's memory and volume, also inside the $5.

## Which to pick

- **Workers:** short handlers, global users, little CPU per request, and
  a database you can put behind Hyperdrive.
- **Railway:** long-lived connections, CPU-heavy steps such as bcrypt or
  image work, native packages, and Postgres on a private network.
- **Staying on Workers:** hash passwords with Web Crypto PBKDF2. At the
  600,000 iterations the [OWASP password storage
  guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
  recommends, it used 46 ms against bcryptjs's 68 ms; both need the Paid
  plan.

## On Gregale

On Gregale (we run it), a TypeScript API runs as an ordinary Node process,
so a `pg` pool, bcrypt and native packages work as they do locally. The
app pauses about a second after its last request and paused time isn't
billed. Hobby is $10 a month for 5 apps with 512 MB each, 200 GB-RAM-hours,
100 GiB of egress and a managed Postgres database. Gregale runs in one
region, Beauharnois in Canada, so users far from it see more latency than
on Workers.

Related: [Cloudflare Workers alternatives](/articles/cloudflare-workers-alternatives),
[Railway alternatives](/articles/railway-alternatives),
[TypeScript hosting beyond cloud functions](/articles/typescript-hosting-beyond-cloud-functions) and
[Docker container hosting cost by duty cycle](/articles/docker-container-hosting-cost-duty-cycle).

Sources: Cloudflare's Workers pricing, limits, [Web
Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)
and Hyperdrive documentation; Railway's plans documentation, checked 20
December 2026; the tests described above.
