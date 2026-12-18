**Gunicorn starts one worker unless you tell it otherwise, and a default
(`sync`) worker serves one request at a time.** That single worker is the
usual reason a Django or Flask app feels slow under a little traffic. Set the
count on the command line:

```sh
gunicorn mysite.wsgi:application --bind 0.0.0.0:$PORT --workers 3
```

A good first number is `(2 × CPU cores) + 1`, the starting point in
Gunicorn's design notes. Then check memory: every worker is a separate Python
process with its own copy of your app, so `workers × memory per worker` has
to fit in the machine with room to spare. When the app mostly waits on a
database or an API, add threads instead of more processes:

```sh
gunicorn mysite.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 4
```

For FastAPI and other ASGI apps, use an ASGI worker class, covered
[below](#pick-a-worker-class).

## What Gunicorn does by default

We ran Gunicorn 27.0.1 with no worker settings:

```text
$ gunicorn app:app -b 127.0.0.1:18081
[INFO] Starting gunicorn 27.0.1
[INFO] Listening at: http://127.0.0.1:18081 (54012)
[INFO] Using worker: sync
[INFO] Booting worker with pid: 54016
```

One `Booting worker` line means one worker. Gunicorn takes its default from
the `WEB_CONCURRENCY` environment variable, which some hosting platforms set
for you, and falls back to 1. With `WEB_CONCURRENCY=3` the same command booted
three workers.

Several places can set the count. In our tests, each one overrode the one
before it:

1. `WEB_CONCURRENCY`
2. a `gunicorn.conf.py` in the working directory (`workers = 4`), which
   Gunicorn loads without being asked
3. `GUNICORN_CMD_ARGS="--workers 3"`
4. `--workers 2` on the command line

So a forgotten `gunicorn.conf.py` silently beats `WEB_CONCURRENCY`. If the
count isn't what you expect, count the `Booting worker` lines in the startup
log.

## How many workers you need

To see the difference, we sent 8 requests at once to an endpoint that takes
1 second (Gunicorn 27.0.1, Python 3.15):

| Settings                  | Worker class | Time for all 8 | Processes that served them |
| ------------------------- | ------------ | -------------: | -------------------------: |
| `--workers 2`             | `sync`       |          4.0 s |                          2 |
| `--workers 8`             | `sync`       |          1.0 s |                          8 |
| `--workers 2 --threads 4` | `gthread`    |          1.0 s |                          2 |

With two sync workers, the other six requests waited in Gunicorn's listen
queue, two at a time. Eight workers or eight threads served them all at once.
Passing `--threads` above 1 switches the worker class to `gthread` by itself;
the log says `Using worker: gthread`.

Processes cost memory and threads mostly don't. A minimal Django 6.1 app
measured on macOS used 29 MB for the Gunicorn master and 44 MB for each
worker: 74 MB in total with one worker and 208 MB with four. A real app
imports more and grows with use, so measure your own:

```sh
ps -o pid,ppid,rss,command -C gunicorn   # Linux; RSS is in KB
```

Then pick the number:

- **CPU-bound code** (templating large pages, image work, heavy
  serialization): about one worker per core, plus one. More workers than
  cores only take turns.
- **I/O-bound code** (most web apps, which wait on a database or other
  services): fewer processes with 2–8 threads each, or more workers if the
  code isn't thread-safe.
- **Count the cores you are given, not the host's.** A `gunicorn.conf.py`
  that computes workers from `multiprocessing.cpu_count()` can see every core
  of the host inside a container with a CPU limit, and start far too many.
  Set a fixed number.
- **Memory decides the maximum.** Take the RAM you have, subtract the master
  and some headroom, and divide by what one worker uses after it has served
  traffic for a while.
- **Each worker holds its own database connections.** Five workers with
  four threads each can open 20 connections; check that your database allows
  that many, across every instance you run.

`--preload` loads the app once in the master before forking. Workers then
share the loaded code until they change it, which saves memory, and an
import error stops Gunicorn at startup instead of in every worker. Open
database connections after the fork, not at import time.

## Pick a worker class

| Worker class                   | Use it for                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `sync` (default)               | WSGI apps (Django, Flask) with short requests; one request per worker                       |
| `gthread`                      | WSGI apps that wait on I/O; set `--threads`                                                 |
| `gevent`                       | WSGI apps with many slow or idle connections, if your libraries work with gevent's patching |
| `uvicorn_worker.UvicornWorker` | ASGI apps (FastAPI, Starlette); install the `uvicorn-worker` package                        |
| `asgi`                         | ASGI apps, with Gunicorn's own worker, added in Gunicorn 24                                 |

For FastAPI, older guides use `-k uvicorn.workers.UvicornWorker`. That still
runs, but Uvicorn 0.58 warns: "The `uvicorn.workers` module is deprecated.
Please use `uvicorn-worker` package instead." The replacement:

```sh
pip install uvicorn-worker
gunicorn main:app -k uvicorn_worker.UvicornWorker --bind 0.0.0.0:$PORT --workers 2
```

Gunicorn 27 also ran the same app with its built-in `-k asgi` worker. If you
don't need Gunicorn's process management, `uvicorn main:app --workers 2` runs
several processes too. Gunicorn 27 no longer has an `eventlet` worker; it was
deprecated in Gunicorn 25.

## WORKER TIMEOUT and "Perhaps out of memory?"

With `--timeout 3` and a request that takes 10 seconds, Gunicorn killed the
worker and the client got a 500 after 3.7 seconds:

```text
[CRITICAL] WORKER TIMEOUT (pid:54212)
[ERROR] Error handling request GET /hang
...
[INFO] Worker exiting (pid: 54212)
[INFO] Booting worker with pid: 54361
```

The default timeout is 30 seconds. For `sync` workers it limits each request.
For `gthread` and the async classes it only checks that the worker process is
still alive, not how long one request takes. Don't fix a timeout by raising
it to minutes: a request that runs that long holds a whole sync worker. Move
the slow work to a background job and return early.

A different line means the operating system killed the worker:

```text
[ERROR] Worker (pid:1234) was sent SIGKILL! Perhaps out of memory?
```

Gunicorn guesses memory because the kernel's out-of-memory killer sends
`SIGKILL`. Lower `--workers`, add threads instead, or give the app more RAM.
`--max-requests 1000 --max-requests-jitter 100` restarts each worker after
about 1,000 requests, which caps the damage from a slow memory leak.

## Worker defaults on hosting platforms

Checked 18 December 2026.

| Platform                               | Who sets the worker count                                        | What you get without setting it                                                                 |
| -------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Gunicorn                               | `--workers`, config file or `WEB_CONCURRENCY`                    | 1 `sync` worker                                                                                 |
| Heroku                                 | The Python buildpack sets `WEB_CONCURRENCY` when each dyno boots | 2 on Eco, Basic and Standard-1X; 4 on Standard-2X; 5 on Performance-M; 17 on Performance-L      |
| Google App Engine (standard, Python 3) | App Engine, when `app.yaml` has no `entrypoint`                  | `gthread` with 4 threads per worker; 4 workers on F1 and B1, 8 on F2, B2 and larger             |
| Google Cloud Run                       | Your container's command                                         | Whatever the command sets; Google's Python guide suggests `--workers 1 --threads 8 --timeout 0` |
| Gregale                                | The start command                                                | Gunicorn's default: 1 `sync` worker for the inferred Django and Flask commands                  |

A `--workers` flag in your start command overrides the value Heroku sets.

## Gunicorn workers on Gregale

Gregale starts Django with `gunicorn <project>.wsgi:application --bind
0.0.0.0:$PORT` and Flask with `gunicorn <module>:<app> --bind 0.0.0.0:$PORT`.
Neither sets a worker count, and Gregale doesn't set `WEB_CONCURRENCY`, so
you get one sync worker until you choose. Set it in a `Procfile`:

```text
# Procfile
web: gunicorn mysite.wsgi:application --bind 0.0.0.0:$PORT --workers 3
```

or as an environment variable, without changing the command:

```sh
gregale env set --app my-site WEB_CONCURRENCY=3 --restart
```

`--restart` makes running instances pick up the new value.

`gregale deploy --dry-run` shows the start command a deploy will use. FastAPI
starts with `uvicorn main:app --host 0.0.0.0 --port $PORT`, one process; for
more, use the Gunicorn command from [Pick a worker class](#pick-a-worker-class)
in your `Procfile`. See [deploy Django](/docs/deploy-django),
[Flask](/docs/deploy-flask) and [FastAPI](/docs/deploy-fastapi).

Size the workers to the instance:

- **CPU:** an instance gets one vCPU per GB of RAM and at least one, so every
  size up to 1 GB has one vCPU. The `micro` and `small` sizes cap it at 250
  and 500 millicores. With one core, `(2 × 1) + 1` gives 3 workers, or fewer
  processes with threads.
- **RAM** is the real limit. The most an app can have is 256 MB on Free,
  512 MB on Hobby, 1024 MB on Pro and 2048 MB on Scale. A deploy that runs
  out fails with `app_runtime_oom`, and the message gives the peak memory the
  app reached; raise RAM with `gregale app scale my-site --ram 768` or run
  fewer workers. See [size an app](/docs/app-sizing).
- **Busy workers and health checks.** Gregale sends `GET /healthz` to a
  running instance every 5 seconds with a 2-second timeout. If every worker
  is stuck on slow requests, that check waits in the queue too, and after 3
  failures in a row Gregale replaces the instance. Keep requests short, or
  add threads so one is free. See [health checks and restarts](/docs/health-checks).
- **More instances instead of more workers.** One instance takes up to 80
  requests at once before Gregale starts another, so with 3 sync workers the
  rest wait inside Gunicorn. To add instances sooner, set a
  `concurrent_requests` target near `workers × threads` in `gregale.yaml`; see
  [scaling policy](/docs/scaling-policy).

`gregale logs my-site` shows Gunicorn's own lines, including `WORKER
TIMEOUT` and `Perhaps out of memory?`.

Related: [exit code 137 (OOMKilled)](/articles/exit-code-137-oomkilled),
[attempted relative import with no known parent package](/articles/attempted-relative-import-with-no-known-parent-package)
and [CSRF verification failed](/articles/csrf-verification-failed).

Sources: Gunicorn's [design notes](https://gunicorn.org/design/),
[settings](https://gunicorn.org/reference/settings/) and
[ASGI worker](https://gunicorn.org/asgi/) docs and the Gunicorn 27.0.1 source,
the [uvicorn-worker](https://github.com/Kludex/uvicorn-worker) package,
Heroku's [Python concurrency](https://devcenter.heroku.com/articles/python-concurrency)
article and [WEB_CONCURRENCY change](https://devcenter.heroku.com/changelog-items/2846),
the App Engine [Python 3 runtime](https://cloud.google.com/appengine/docs/standard/python3/runtime)
and Cloud Run's [Python tips](https://cloud.google.com/run/docs/tips/python),
checked 18 December 2026.
