**Yes. Vercel runs Python, including FastAPI, Flask, Django and any other ASGI
or WSGI app, and Go servers as Vercel Functions. A root `Dockerfile` also
deploys, on the Container runtime, in beta on every plan.** Python is
generally available, while the Go and Container runtimes are in beta. All of
them share the function limits: on the free Hobby plan, 2 GB of memory and 300
seconds per request. **Where it gets hard is what a function can't do:** keep a
file, run for hours, or listen for anything but HTTP.

| Your backend                                 | On Vercel                                                                                |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| FastAPI, Flask or Django API                 | Works, no Dockerfile needed. [How it deploys](#what-each-runtime-runs)                   |
| Go server with chi or gin                    | Works, in beta                                                                           |
| Any Docker image that serves HTTP            | Works, in beta. [What it costs](#what-a-container-costs-on-vercel)                       |
| Uploads over 4.5 MB through your API         | Up to 20 MiB in beta for Python, Node.js and Bun. Above that, upload straight to storage |
| SQLite, or files the app writes              | Doesn't work: files are gone when the instance stops                                     |
| A worker that runs all the time              | Only as a Daemon, in beta. It gets no web traffic and its memory is billed all the time  |
| A job that takes an hour                     | Not in one request. Split it with Workflows or Queues, or run it elsewhere               |
| A database server, or anything on a TCP port | Doesn't work. Use a hosted database                                                      |

_Gregale publishes this page. Vercel’s runtimes, limits and quotas come from
its own docs, checked on December 25, 2026:
[runtimes](https://vercel.com/docs/functions/runtimes),
[Python](https://vercel.com/docs/functions/runtimes/python),
[Go](https://vercel.com/docs/functions/runtimes/go),
[Container runtime](https://vercel.com/docs/functions/runtimes/container),
[function limits](https://vercel.com/docs/functions/limitations),
[pricing](https://vercel.com/docs/functions/usage-and-pricing),
[WebSockets](https://vercel.com/docs/functions/websockets),
[Daemons](https://vercel.com/docs/daemons) and the
[Hobby plan](https://vercel.com/docs/plans/hobby). Gregale’s come from its
[plans page](/docs/plans)._

## What each runtime runs

| You have                                        | Vercel runtime                          | Status | How it deploys                                                                                                                                                                                                |
| ----------------------------------------------- | --------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flask, FastAPI, Django or another ASGI/WSGI app | Python 3.12 (the default), 3.13 or 3.14 | GA     | Vercel detects the framework from `requirements.txt`, `pyproject.toml` or `Pipfile` and loads `app` (`application` for Django) from an entrypoint such as `app.py`, `main.py` or `wsgi.py`                    |
| A Go `net/http` server, with chi or gin         | Go                                      | Beta   | A root `go.mod` and `main.go`, `cmd/api/main.go` or `cmd/server/main.go`. The server listens on `$PORT`. Files in `/api` that export an `http.HandlerFunc` become separate functions instead                  |
| Anything with a Dockerfile                      | Container                               | Beta   | A root `Dockerfile` or `Containerfile`, when no other framework is detected, or a `Dockerfile.vercel`. The image is pushed to Vercel Container Registry and must serve HTTP, on port 80 unless you set `PORT` |

Vercel also has Node.js, Bun, Ruby, Rust and WebAssembly runtimes. To run a Python or
Go backend next to a frontend in one project, Vercel’s Services routes paths
such as `/api/*` to the backend on the same domain.

## The limits that apply to all of them

Every runtime, containers included, runs as a Vercel Function on Fluid
compute:

|                            | Hobby (free)                                                         | Pro                                              |
| -------------------------- | -------------------------------------------------------------------- | ------------------------------------------------ |
| Memory and CPU             | 2 GB, 1 vCPU                                                         | 2 GB by default, up to 4 GB and 2 vCPUs          |
| Maximum time per request   | 300 seconds                                                          | 300 seconds by default, up to 800; 1,800 in beta |
| Bundle size (uncompressed) | 250 MB, or 500 MB for Python; up to 5 GB with large functions (beta) | The same                                         |
| Request body               | 4.5 MB; 20 MiB in beta for Node.js, Python and Bun                   | The same                                         |
| File system                | Read-only, with up to 500 MB of writable `/tmp`                      | The same                                         |
| Regions                    | One (`iad1` unless you change it)                                    | Several                                          |

Large functions cover the Node.js, Bun and Python runtimes, not containers.
What the limits mean in practice:

- **No local database file.** `/tmp` belongs to one instance and is gone when
  it stops, so SQLite, Django’s default, can’t keep your data. Vercel points
  you to a hosted database from its Marketplace.
- **Long jobs need another tool.** A request still running at its maximum
  duration ends with a 504, `FUNCTION_INVOCATION_TIMEOUT`. For longer work
  Vercel offers Workflows and Queues, which split a job into short steps, and
  Daemons: container processes that run all the time, in beta and in production
  deployments only.
- **WebSockets work, up to the maximum duration.** They’re on every plan. A
  connection stays on one function instance and closes when the function
  reaches its maximum duration, so clients must reconnect. Python apps can use
  python-socketio or Flask-SocketIO.

## What a container costs on Vercel

A container bills the same way as any other function. Three things are counted:

- **Active CPU:** only the time your code is computing. Waiting for a database
  or another API doesn’t count.
- **Provisioned memory:** the instance’s memory from its first request until its
  last request in flight finishes. Waiting for I/O does count here. Several
  requests at once share one instance, so they don’t add up.
- **Invocations:** each request.

A container instance stays up for 5 minutes after its last request in production,
and 30 seconds in previews. You don’t pay for those minutes. They only mean that
the next request doesn’t have to start a new one.

**On Hobby**, the month includes 4 hours of Active CPU, 360 GB-hours of memory and
1 million invocations. Every instance has 2 GB, so the memory covers 180 hours
with at least one request in progress. In most cases, going over a limit means
waiting until 30 days have passed. Hobby is for personal, non-commercial projects.

**On Pro**, $20 a month includes one developer seat and $20 of usage. After that,
prices start at $0.128 per hour of Active CPU, $0.0106 per GB-hour of memory and
$0.60 per million invocations, depending on the region. An API that has a request
in progress for 3 hours a day on a 2 GB instance uses 180 GB-hours a month: $1.91
of memory, plus the CPU it really uses.

A Daemon is the exception. It never stops, so its memory is billed for every hour
of the month: 2 GB is about $15.

## Seven habits that decide where a backend fits

The left column is what most often stops a move to serverless functions. We tried each one on Gregale on
December 29, 2026: a FastAPI app from source, a Go server from source, and a Dockerfile with ffmpeg.
Each app had 512 MB.

| What the backend does                     | Vercel, from its docs                     | Gregale, what we saw                                                                              |
| ----------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Takes a 48 MB upload through the API      | 4.5 MB, or 20 MiB in beta                 | Arrived complete, checked with SHA-256. Needs Pro; Hobby takes 25 MiB                             |
| Holds a request open for 150 seconds      | Works, up to 300 s on Hobby               | Stopped at 30 s by default, worked with `--request-timeout 180`. Needs Pro; Hobby allows 1 minute |
| Holds a WebSocket longer than 5 minutes   | Closes at the function's maximum duration | Still open after 330 seconds, when we closed it                                                   |
| Works on for 20 s after it has answered   | `waitUntil` in Node.js; Queues for Python | By default it stood still: 2 of 20 steps after 30 s. With `pause: when_idle`, all 20              |
| Runs ffmpeg                               | In a container, in beta                   | A 60-second 720p clip took 13.8 seconds                                                           |
| Keeps a SQLite file between requests      | Gone when the instance stops              | 23 rows stayed through several pauses                                                             |
| Keeps a SQLite file through a new release | Gone                                      | **Gone too: 0 rows**                                                                              |

The last two rows are a trap on both. SQLite looks fine for days, and the next release empties it.
Use a managed database, wherever you host.

The background row needs one setting in `gregale.yaml`, and then the app is billed for its idle
minutes too:

```yaml
lifecycle:
  pause: when_idle
```

### How long the first deploy took

| Backend                           | From source to live |
| --------------------------------- | ------------------- |
| FastAPI, from `requirements.txt`  | 25 seconds          |
| Go 1.24 `net/http`, from `go.mod` | 39 seconds          |
| Dockerfile that installs ffmpeg   | 83 seconds          |

`gregale deploy` found the framework and the start command for the first two. There was no
Dockerfile and nothing to configure.

## When Vercel is the right choice

- **Your frontend is already on Vercel** and the backend is a Python, Go or
  Node.js API: Services runs both in one project behind one domain.
- **Requests take minutes, not seconds.** Vercel allows 300 seconds per
  request on Hobby and up to 800 on Pro.
- **You need memory:** 2 GB per instance on the free plan, and 4 GB on Pro.

## Where Gregale fits

Gregale, which we make, runs a whole app in its own microVM, from source or a
Docker image: Python, Node.js, Bun, Go, PHP or anything else in a container.
Containers are not a beta feature here. For quiet apps the two bill in a similar
way: Vercel stops when the last request finishes, and Gregale pauses the app about
a second later. The differences are elsewhere:

- **Waking up.** An app parks after 1 minute idle on Free and Hobby. The next
  request restores it from a snapshot in 50 to 83 ms in
  [our measurements](/articles/cold-start-times-by-language), with your app already
  started, so your code doesn’t start again from zero.
- **CPU is included.** You pay for the plan’s memory while the app runs, and
  nothing extra for heavy computing.
- **One price with Postgres.** Hobby is $10 a month for 5 apps with 512 MB
  each, 200 GB-RAM-hours and a managed Postgres database with 1 GiB of storage
  and 25 CU-hours of compute. On Vercel a database comes from a Marketplace
  provider.
- **The free plan is smaller.** Gregale Free runs 1 app with 256 MB and 20
  GB-RAM-hours a month, and requests can take up to 30 seconds. It’s HTTP only with one hourly cron; WebSockets, per-minute crons and Postgres need Hobby. Vercel Hobby includes far
  more memory-hours.

So the trade is plain. If a backend needs more than 512 MB or runs requests for
minutes, Vercel’s limits are higher on the lower plans. If you want a commercial
app with its database on one $10 bill, or a container without beta limits,
Gregale fits better. It has one region, in Canada, so for users far away Vercel
is closer. See [Vercel alternatives](/articles/vercel-alternatives),
[a FastAPI backend for a Next.js app on Vercel](/articles/connect-vercel-preview-to-backend-pr#production-one-fixed-address)
or [Does Vercel have cold starts?](/articles/does-vercel-have-cold-starts)

## Check that your backend fits

1. Look for files the app writes: SQLite, uploads, caches. Move them to a
   database or object storage first, wherever you host.
2. Find your slowest request. Over 300 seconds needs Vercel Pro or another
   design.
3. Find your largest upload. Over 4.5 MB needs the beta or a direct upload.
4. Run the image locally with a memory limit:
   `docker run --rm -m 2g -e PORT=8080 -p 8080:8080 my-api`. If it is killed
   there, it will be killed on Hobby too.
5. Check that it answers on the port: `curl -i http://localhost:8080/`.

## What we verified

Vercel’s runtimes, limits, prices and quotas come from its docs on December 25, 2026. That day the Go and Container runtimes and Daemons were in beta. We didn’t
deploy to Vercel for this page. The Gregale results are from December 29, 2026, on a Scale account.
Smaller plans have lower limits, which the table names; the rest are on the [plans page](/docs/plans). Its restore
times are from [cold start times by language](/articles/cold-start-times-by-language).
