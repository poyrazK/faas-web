**`No open ports detected` is Render telling you it scanned your web
service and found nothing listening, so it can't send traffic to it.** Render
expects every web service to bind to host `0.0.0.0` on a port, by default the
one in the `PORT` environment variable, which is `10000`. If the scan times
out before a port opens, the deploy fails. The fix is almost always one of
three things: the server listens on `localhost` instead of `0.0.0.0`, it
starts too late, or the service isn't a web server at all.

Check what your start command actually binds to. Run it locally with the
same variables, then list the listening sockets:

```sh
PORT=10000 npm start &          # or your Python, Go, Ruby start command
lsof -nP -iTCP -sTCP:LISTEN | grep -E ':10000|:3000|:8000'
```

We ran the same Node.js server twice, once with a hardcoded loopback bind
and once on `$PORT` with no host:

```text
node  61178 you  12u  IPv4 0xfceb…  0t0  TCP 127.0.0.1:3000 (LISTEN)
node  61180 you  12u  IPv6 0x672f…  0t0  TCP *:10000 (LISTEN)
```

The first fails Render's check; the second passes. `127.0.0.1` or
`localhost` in that column means only processes inside the same machine can
connect. Render's port scan and its proxy come from
outside the instance, so they can't.

## What Render checks

Render's docs say a web service must bind to a port on host `0.0.0.0` to
receive HTTP requests, recommend the `PORT` environment variable, and set it
to `10000` by default. If you bind a different port, Render is usually able
to detect and use it. When it can't find any bound port before its scan times
out, the deploy fails with this message. Render's troubleshooting page lists
the causes: the service doesn't bind to any ports, it binds to the wrong host
and port, or it has conflicting port bindings, and it adds a fix that is easy
to miss: bind the host and port as early as possible in your code.

## Common causes and fixes

### 1. The server listens on localhost

Most frameworks default to loopback in development. Pass the host
explicitly:

| Server                   | Command that binds every interface             |
| ------------------------ | ---------------------------------------------- |
| Uvicorn (FastAPI)        | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Gunicorn (Django, Flask) | `gunicorn app:app --bind 0.0.0.0:$PORT`        |
| Rails                    | `bundle exec rails server -b 0.0.0.0 -p $PORT` |
| Vite preview             | `vite preview --host 0.0.0.0 --port $PORT`     |
| Next.js                  | `next start -H 0.0.0.0 -p $PORT`               |
| Node `http` / Express    | `app.listen(process.env.PORT, '0.0.0.0')`      |

Uvicorn's default is `127.0.0.1:8000`, so a bare `uvicorn main:app` always
fails this check.

### 2. The port is hardcoded

`app.listen(3000)` listens on 3000 whatever Render sets. Render can often
detect it anyway, but a server that reads `process.env.PORT` (or
`os.environ["PORT"]`) works on every platform and removes the guesswork.

### 3. The server opens its port late

Migrations, cache warm-ups, model downloads or a long `await` before
`listen()` all delay the port. If the scan finishes first, the deploy fails
even though the app would have come up. Open the port first and do slow work
after, or move migrations to a pre-deploy command.

### 4. It's not a web server

A queue consumer, a Discord bot using the gateway, or a cron script never
opens a port. Render's own advice is to run it as a background worker rather
than a web service.

### 5. The process exits

A crash on startup also leaves no port open. Read the deploy log above the
message: a stack trace, `ModuleNotFoundError` or a missing environment
variable is the real error. For Uvicorn import failures see
[Error loading ASGI app](/articles/error-loading-asgi-app).

## Seven port mistakes, and what a deploy says about each

"No open ports" is one message for very different mistakes. To see them apart, on 29
December 2026 we made each one on purpose and released it to a live app on Gregale, our
hosting platform:

| What we broke                                   | What the deploy said                                            | Failed after |
| ----------------------------------------------- | --------------------------------------------------------------- | ------------ |
| `listen(3000, '127.0.0.1')` written in the code | Your app is listening on 127.0.0.1                              | 55 s         |
| The same address, from a variable               | Your app is listening on 127.0.0.1                              | 61 s         |
| Port 4000, when `PORT` was 3000                 | Your app isn't accepting traffic on the port we expect          | 58 s         |
| A worker with no web server                     | Nothing listened on :3000 within the 30s startup deadline       | 59 s         |
| 40 seconds of warm-up before `listen()`         | The same message                                                | 59 s         |
| 100 seconds of warm-up before `listen()`        | The same message                                                | 57 s         |
| A missing file, so the process ended at once    | Your app crashed, with `ERR_MODULE_NOT_FOUND` and the file name | 31 s         |

The times include the build. Three lessons:

- **A crash fails sooner than a missing port.** If the deploy ends quickly, look for a stack
  trace, not for a port.
- **"Nothing listened" has two meanings.** The worker would never have opened a port. The
  slow app would have, 10 seconds later. Only your own log tells them apart, so print one
  line when the server starts to listen.
- **The slow app needed more time or less work.** With `startup_deadline_s: 60` in
  `gregale.yaml`, the same 40-second version went live. The limit is 30 seconds by default,
  up to 60 on Pro and 120 on Scale. Opening the port first works on every host.

The worker went live when we released it as a worker, with `--execution-mode worker`. That
is the same advice Render gives.

All seven failed before they got any visitors. The old version answered one request a
second all the time, and none of them failed.

## The same check on other platforms

Every platform that routes HTTP to a container needs the app on an
interface it can reach, and each names the failure differently. Checked 19
December 2026:

| Platform         | Port the app should use                                                                          | What a missing port looks like                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Render           | `0.0.0.0` and `PORT`, default `10000`; other ports usually detected                              | `No open ports detected`, deploy fails                                                                                          |
| Heroku           | The assigned `$PORT`                                                                             | `R10 - Boot timeout`: a web process took longer than 60 seconds to bind to its assigned `$PORT`                                 |
| Google Cloud Run | `PORT`, default `8080`; the ingress container should not listen on `127.0.0.1`                   | `The user provided container failed to start and listen on port defined by PORT=8080`                                           |
| Fly.io           | `0.0.0.0` on `internal_port` from `fly.toml`                                                     | `WARNING The app is not listening on the expected address`                                                                      |
| Gregale          | `0.0.0.0` and `PORT`; taken from the deployment, else the image's single exposed port, else 8080 | One of the [messages above](#seven-port-mistakes-and-what-a-deploy-says-about-each); the deploy fails and the old version stays |

## Ports on Gregale

Gregale has the same rule: [listen on `0.0.0.0:$PORT`](/docs/container-troubleshooting).
For an image, it takes the port from the deployment, otherwise the image's
single exposed TCP port, otherwise 8080. If your code names `localhost` or
`127.0.0.1`, `gregale deploy --dry-run` warns you before you upload anything.

For a container image, check the port locally before you deploy. The boot
check runs the image the way Gregale starts it:

```sh
gregale doctor --image ghcr.io/acme/api:1.2 --boot
```

It reports whether the container answered `GET /` on `0.0.0.0:$PORT` and was
still running 10 seconds after it started. When nothing answers, it reads
the container's listening sockets and names the mistake, such as a server
bound to `127.0.0.1` or to a port other than `$PORT` (that diagnosis needs
`cat` in the image). An image that exposes several TCP ports leaves the
default ambiguous; `gregale deploy check --image REF` warns about it. See the
[boot check guide](/docs/container-boot-check).

Keep slow work out of startup on Gregale too. Gregale only routes to an
instance once its health path answers 2xx, so a server that never gets
there doesn't serve; `gregale doctor --boot --healthcheck-path /healthz`
reports that case locally as `boot_health_failed`. Run
migrations as a [release command](/docs/postgres-migrations) instead of in
server startup, so a failed migration stops the release, not the server.

Related: [EADDRINUSE: address already in use](/articles/eaddrinuse-address-already-in-use),
[502 Bad Gateway](/articles/502-bad-gateway),
[CrashLoopBackOff](/articles/crashloopbackoff) and
[test a Docker image boots before deploy](/articles/test-docker-image-boots-before-deploy).

Sources: Render's [web services](https://render.com/docs/web-services) and
[deploy troubleshooting](https://render.com/docs/troubleshooting-deploys)
docs, Heroku's [error codes](https://devcenter.heroku.com/articles/error-codes),
Google Cloud Run's [container contract](https://cloud.google.com/run/docs/container-contract)
and [troubleshooting](https://cloud.google.com/run/docs/troubleshooting) pages,
and Fly.io's [troubleshooting guide](https://fly.io/docs/getting-started/troubleshooting/),
checked 19 December 2026.
