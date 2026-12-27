**Deno Deploy will be sunset in April 2027 following Deno's October 9, 2026 announcement joining Cloudflare.** Teams running production Deno apps have two realistic exits before shutdown: **refactor onto Cloudflare Workers** (the official migration path, moving `Deno.KV` transactions onto **Durable Objects** rather than eventually-consistent Workers KV), or **run `Deno.serve()` unchanged inside a `Dockerfile` on a container PaaS** such as Cloud Run, Fly.io, Render, Railway, or Gregale.

_Checked against Deno, Cloudflare, and vendor documentation on December 9, 2026._

## Path 1: Migrate to Cloudflare Workers (recommended for global edge & Deno KV)

Cloudflare provides official migration guidance for paying Deno Deploy customers, but Deno code does not run unmodified inside the Workers isolate runtime:

| Deno Deploy Primitive             | Cloudflare Workers Equivalent                              | Gotcha to verify before cutover                                                                          |
| --------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `Deno.serve(...)`                 | `export default { fetch(req, env, ctx) }`                  | Rewrite entrypoint from imperative server to module fetch handler                                        |
| `Deno.env.get('KEY')`             | `env.KEY` inside `fetch` handler + `wrangler.toml` secrets | Pass `env` explicitly into helpers instead of global lookup                                              |
| `Deno.cron(...)`                  | `scheduled()` handler + `[triggers] crons = [...]`         | Different invocation contract and test tooling                                                           |
| **Deno KV** (atomic transactions) | **Cloudflare Durable Objects** (or D1)                     | **Do not use Workers KV** if your code relies on atomic transactions—Workers KV is eventually consistent |

## Path 2: Run unchanged Deno containers on a container PaaS

If your app imports heavier `npm:` / JSR dependencies, executes long tasks beyond edge CPU budgets, or simply needs `Deno.serve()` to boot unchanged, wrap it in a minimal container (`FROM denoland/deno:2.x`) and deploy to a container host:

| Host                                | Deno Support                                                      | Scale-to-Zero & Wake                          | Global Edge vs Single Region            | Bundled Postgres                               |
| ----------------------------------- | ----------------------------------------------------------------- | --------------------------------------------- | --------------------------------------- | ---------------------------------------------- |
| **Cloudflare Workers / Containers** | Native JS/TS isolate refactor (`fetch`), or Cloudflare Containers | Zero idle on Workers; metered Containers      | Global Cloudflare edge                  | Separate (D1 / Hyperdrive + external Postgres) |
| **Fly.io**                          | `Dockerfile` (`FROM denoland/deno:...`)                           | Autostop/suspend (`$2.19`/mo `256 MB`)        | Multi-region edge Machines              | Managed Postgres from `$4`/mo                  |
| **Google Cloud Run**                | `Dockerfile` (`PORT` env var)                                     | Request-based (`0` idle + free tier)          | Regional / multi-region                 | Separate Cloud SQL                             |
| **Railway / Render**                | `Dockerfile`                                                      | Railway Serverless `5–10m`; Render Free `15m` | Multiple regions                        | Managed Postgres                               |
| **Gregale**                         | `Dockerfile` container deploy (GA; **no native Deno buildpack**)  | **~1s** pause-in-RAM + SSD snapshot park      | **Single region** (Beauharnois, Canada) | Included on Hobby (`$10`/mo+)                  |

## Important Gregale caveats for Deno containers

Read [Container compatibility](/docs/container-compatibility) before putting a Deno container into production on Gregale:

- **No native Deno buildpack or benchmark:** You must supply a `Dockerfile` (`PORT` listening on `0.0.0.0`). Wait/cold-start timings for Deno containers have not been benchmarked on Gregale production.
- **Always use Web Crypto (`crypto.randomUUID()` / `crypto.getRandomValues()`), never `Math.random()`:** Per Gregale's container-compatibility docs, **Deno and Bun do not load Gregale's Node `Math.random` PRNG reseed after snapshot restore**—meaning `Math.random()` across snapshot wakes is unsafe for tokens or IDs.
- **No Deno KV drop-in:** State belongs in Managed PostgreSQL (`$10`/mo Hobby+) or S3-compatible object storage.

We ran a small `Deno.serve()` app on Gregale from a six-line Dockerfile on December 26, 2026: it was live 58 seconds after the command. [Gregale vs Deno Deploy](/vs/deno-deploy) lists what moves and what you have to replace.

See [Cloudflare Workers alternatives](/articles/cloudflare-workers-alternatives) and [Container compatibility](/docs/container-compatibility).

## Sources

Checked December 9, 2026: [Deno is joining Cloudflare](https://deno.com/blog/cloudflare), [Deno Deploy docs](https://docs.deno.com/deploy), [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Container compatibility](/docs/container-compatibility), and [Gregale pricing](/pricing).
