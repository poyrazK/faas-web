**Move the API and jobs first and leave the site on Netlify. Point the
`/api/*` rewrite at the new backend with status 200, so the browser keeps
one origin and its cookies; switching back is the same one-line change.
Netlify ends proxied requests after 26 seconds, so a long job has to
answer `202` at once and finish in a worker. Move the static site later,
or not at all.**

```toml
# netlify.toml: before, the API ran as Netlify Functions
[[redirects]]
  from = "/api/*"
  to = "https://api.example.com/api/:splat"   # was /.netlify/functions/:splat
  status = 200
```

## Find everything the project runs

Netlify spreads server-side work across function files, `netlify.toml`
and HTML attributes. This script lists it; we ran it on a sample project
with five functions on 20 December 2026.

```sh
#!/bin/sh
# List what a Netlify project runs besides static files.
F=netlify/functions
echo "== Functions";  ls "$F" | sed 's/\.[mc]\{0,1\}[jt]s$//'
echo "== Scheduled (in code or netlify.toml)"
grep -rlE 'schedule *:' "$F"
awk '/^\[functions\./{n=$0} /^ *schedule *=/{print n, $3}' netlify.toml
echo "== Background (config or -background name)"
grep -rlE 'background *: *true' "$F"; ls "$F" | grep -- '-background'
echo "== Rewrites with status 200 (proxies)"
grep -B3 -E 'status *= *200' netlify.toml | grep -E '^ *(from|to) *='
[ -f dist/_redirects ] && grep -E ' 200!?$' dist/_redirects
echo "== Netlify Forms"
grep -rlE 'data-netlify="true"|<form[^>]* netlify[ >]' --include='*.html' dist
```

```text
== Functions
nightly-export
orders
report-background
resize
send-digest
== Scheduled (in code or netlify.toml)
netlify/functions/send-digest.mts
[functions."nightly-export"] "@daily"
== Background (config or -background name)
netlify/functions/resize.mts
report-background
== Rewrites with status 200 (proxies)
  from = "/api/*"
  to = "/.netlify/functions/:splat"
  from = "/legacy/*"
  to = "https://old-api.example.com/:splat"
== Netlify Forms
dist/contact.html
```

Change `dist` to your publish directory. A scheduled function can be
declared in code or in `netlify.toml`, and a background function by
`config.background` or a `-background` name, so check both.

## Where each piece goes

Checked 20 December 2026, against Netlify's [function
configuration](https://docs.netlify.com/build/functions/configuration/),
[background
functions](https://docs.netlify.com/build/functions/background-functions/),
[scheduled
functions](https://docs.netlify.com/build/functions/scheduled-functions/)
and [rewrites and
proxies](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/)
documentation.

| On Netlify                             | Limit there                                         | After the move                                                   |
| -------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------- |
| Synchronous functions                  | 60 s, 1 GB by default                               | Routes in one API service                                        |
| Background functions                   | 15 min; retried after 1 and then 2 minutes on error | An endpoint that queues the job and returns `202`, plus a worker |
| Scheduled functions                    | 30 s; only on the published deploy                  | Cron jobs on the new host                                        |
| Rewrites to functions (`status = 200`) | Proxied requests end after 26 s                     | The same rewrite, pointed at the new API                         |
| Netlify Forms                          | Free on credit plans                                | Keep them while the site stays on Netlify                        |
| Netlify Blobs                          | —                                                   | Object storage                                                   |
| Environment variables                  | —                                                   | The new host's secrets                                           |

## The move, in order

1. **Run the inventory** and list each function's callers, schedule and
   side effects.
2. **Port the synchronous functions** into one service. Handlers written
   as `export default async (req) => Response` use the standard Request
   and Response, so most of the code moves as is. Replace anything read
   from Netlify's `context` argument, such as geolocation or cookies
   helpers.
3. **Turn background functions into queued jobs.** Netlify retries a
   failed background function twice, so your jobs already need to be
   safe to repeat. Keep that: build an idempotency key from the job's ID.
4. **Recreate schedules as cron jobs,** in UTC, as Netlify's are.
5. **Deploy the API at its own URL** and test it with production-like
   data, including requests that take longer than 26 seconds.
6. **Switch the rewrite** in `netlify.toml` and deploy. Roll back by
   restoring the old `to` line.
7. **Delete the old functions** after a week without traffic to them.

## What changes on the Netlify bill

Netlify bills function compute at 10 credits per GB-hour; that goes away
for the functions you move. Proxied requests still pass through Netlify,
so they still count as web requests, 2 credits per 10,000, and their
responses as bandwidth, 20 credits per GB. Large downloads, such as
export files, are better served straight from object storage.

## On Gregale

On Gregale (we run it), the API and its jobs deploy as one app from your
repository or Dockerfile and scale to zero when idle. Crons send an HTTP
request on schedule, as often as every minute; a request can run for 1
minute on Hobby, 5 on Pro and 15 on Scale, so a job longer than that goes
to a worker service. Files go to object storage. Give the app a custom
domain such as `api.example.com` and point Netlify's rewrite at it. Hobby
is $10 a month for 5 apps with a managed Postgres database.

Related: [can Netlify host a backend](/articles/can-netlify-host-a-backend),
[Render vs Netlify for a site with a background job](/articles/render-vs-netlify-site-with-background-job) and
[run a Node.js API and a worker together](/articles/nodejs-api-and-worker).

Sources: Netlify's functions, background functions, scheduled functions,
forms, credits and rewrites documentation, checked 20 December 2026; the
inventory run described above.
