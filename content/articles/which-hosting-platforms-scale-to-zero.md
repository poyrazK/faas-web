**Most of them do, on very different terms. Google Cloud Run, Azure Container
Apps, Fly.io, Koyeb and Modal scale to zero by default or with one setting,
Railway does once you turn on Serverless, and Vercel’s functions do. Render
and Heroku put only their Free and Eco tiers to sleep, DigitalOcean App
Platform has scale to zero in a private preview, and AWS App Runner doesn’t
scale to zero at all and is closed to new customers.** What differs is how
long each platform waits before it stops an idle app, what it still bills
while the app is at zero, and how long the first request then waits.

| What matters most to you                                    | Start with                                                                                                                  |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Traffic comes every minute or two, and you want to pay less | [Google Cloud Run](#does-google-cloud-run-scale-to-zero) or [Gregale](#does-gregale-scale-to-zero)                          |
| The first request after a break must be fast                | [Gregale](#does-gregale-scale-to-zero), or [Fly.io](#does-flyio-scale-to-zero) with suspend                                 |
| The app needs a GPU                                         | [Modal](#does-modal-scale-to-zero), [Koyeb](#does-koyeb-scale-to-zero) or [Cloud Run](#does-google-cloud-run-scale-to-zero) |
| You're on Azure                                             | [Azure Container Apps](#does-azure-container-apps-scale-to-zero)                                                            |
| A test app that may take a minute to wake                   | [Render](#does-render-scale-to-zero)                                                                                        |
| What it costs in dollars                                    | [Three monthly bills, worked out](#three-monthly-bills-worked-out)                                                          |
| Your app never goes to sleep                                | [What keeps an app awake](#what-keeps-an-app-awake-four-habits-measured)                                                    |

_Gregale publishes this page. Each platform’s behavior comes from its own
docs, checked on December 25, 2026:
[Cloud Run autoscaling](https://cloud.google.com/run/docs/about-instance-autoscaling),
[Azure Container Apps scaling](https://learn.microsoft.com/en-us/azure/container-apps/scale-app),
[Fly.io autostop/autostart](https://fly.io/docs/launch/autostop-autostart/),
[Koyeb Scale-to-Zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero),
[Modal scaling](https://modal.com/docs/guide/scale),
[Railway Serverless](https://docs.railway.com/deployments/serverless),
[Vercel Functions pricing](https://vercel.com/docs/functions/usage-and-pricing),
[Render’s free instances](https://render.com/docs/free),
[DigitalOcean App Platform scaling](https://docs.digitalocean.com/products/app-platform/how-to/scale-app/)
and [Scale to Zero](https://docs.digitalocean.com/products/app-platform/how-to/scale-to-zero/),
and AWS App Runner’s
[autoscaling](https://docs.aws.amazon.com/apprunner/latest/dg/manage-autoscaling.html)
and [availability change](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html).
Heroku comes from its docs as checked for our page on
[Heroku’s plans](/articles/is-heroku-free). Gregale’s defaults come from its [idle timeout guide](/docs/scale-to-zero-idle-timeout)._

## At a glance

| Platform                      | Scales to zero?                               | When it scales down                                                                                                   | The first request after                                                                   |
| ----------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Gregale**                   | Yes, idle HTTP apps on every plan             | Pauses about a second after the last request when idle; parks after 1 to 10 minutes, by plan, unless it freezes first | In our test, restore medians were 50 to 83 ms and client header times were 460 to 514 ms  |
| **Google Cloud Run**          | Yes, by default                               | When no requests are in flight; an idle instance can stay up to 15 minutes                                            | A cold start; its docs give no figure                                                     |
| **Azure Container Apps**      | Yes, by default                               | When its scale rule sees no work; event rules wait a 300-second cool-down                                             | A cold start; its docs give no figure                                                     |
| **Fly.io**                    | Yes, with the settings `fly launch` writes    | After several idle minutes; the proxy checks every few minutes                                                        | About 2 seconds or more from stopped; a few hundred ms from suspended                     |
| **Koyeb**                     | Yes, in public preview; new accounts need Pro | After 5 idle minutes; 1 hour on the Free Instance                                                                     | 1 to 5 seconds from Deep Sleep; about 200 ms from Light Sleep (preview)                   |
| **Modal**                     | Yes, by default                               | After its `scaledown_window` of idle seconds                                                                          | A cold start; its docs give no figure                                                     |
| **Vercel**                    | Yes, functions and containers                 | Memory billing stops when the last request finishes; a container stays ready for 5 minutes more                       | A cold start; see [Does Vercel have cold starts?](/articles/does-vercel-have-cold-starts) |
| **Railway**                   | Yes, when you turn on Serverless              | Typically 5 to 10 minutes without outbound traffic                                                                    | A short delay, by Railway’s docs                                                          |
| **Render**                    | Free web services only                        | After 15 minutes without inbound traffic                                                                              | About a minute                                                                            |
| **Heroku**                    | Eco dynos only                                | After 30 minutes without web traffic                                                                                  | A short delay; Heroku gives no number                                                     |
| **DigitalOcean App Platform** | In private preview, for web services          | After an inactivity period you set, from 10 minutes to 24 hours                                                       | Its docs give no figure                                                                   |
| **AWS App Runner**            | No                                            | Never below the minimum number of provisioned instances                                                               | No cold start, because an instance is always provisioned                                  |

## Platform by platform

### Does Google Cloud Run scale to zero?

Yes. Minimum instances default to 0, and Cloud Run scales a service to zero
when it isn’t handling requests. To cut cold starts it may keep an idle
instance for up to 15 minutes, but under request-based billing, the default,
you pay only while requests are in flight, plus instance startup and
shutdown. A service that works outside
requests, such as a background thread, should set minimum instances to at
least 1, because only a request can scale it up from zero.

### Does Azure Container Apps scale to zero?

Yes. The minimum number of replicas per revision defaults to 0, and the
default HTTP scale rule scales an app with ingress down to zero. Event-driven
rules wait a 300-second cool-down after the last event. An app scaled to zero
has no usage charges; replicas kept in memory but not processing may be
billed at a lower idle rate. An app without ingress and without a scale rule
scales to zero and can’t start again, so give it a rule or a minimum of 1.

### Does Fly.io scale to zero?

Yes. With `auto_stop_machines = "stop"` and `min_machines_running = 0`, which
`fly launch` writes by default, Fly Proxy stops all of an app’s Machines when
there is no traffic and starts one when a request arrives. A stopped Machine
takes about 2 seconds or more to start; with `"suspend"` it resumes in a few
hundred milliseconds. A stopped or suspended Machine isn’t billed for CPU or
RAM, only for its root file system at $0.15 per GB for 30 days, and volumes
are billed in full.

### Does Koyeb scale to zero?

Yes, on Standard CPU and GPU instances with the minimum set to zero. Koyeb still
calls the feature a public preview. A service sleeps after 5 idle minutes by
default, and Pro and higher plans can change that. The Free Instance always sleeps
after an hour without traffic. A new account has to take the Pro plan, $29 a month
with $10 of compute in it, so a sleeping app isn’t free there.
Waking from Deep Sleep, the default, takes 1 to 5 seconds; Light Sleep, in
public preview and free during it, uses snapshots to start in about 200 ms.

### Does Modal scale to zero?

Yes. Modal Functions scale to zero by default when there are no inputs.
`min_containers` keeps warm containers, and `scaledown_window` sets how long
an idle container may wait before it shuts down.

### Does Vercel scale to zero?

Yes. Vercel Functions start on demand and don’t run without traffic. Memory is
billed until the last request in flight finishes, and CPU only while your code
computes. Containers on the Container runtime, in beta, are billed the same way.
They stay up for 5 minutes after the last request in production, or 30 seconds in
previews, but you don’t pay for that wait. Daemons are different: they never stop,
and their memory is billed all the time.

### Does Railway scale to zero?

Yes. Enable Serverless and deploy the service for the setting to take
effect. Railway checks outbound traffic periodically. Services usually
sleep after 5 to 10 minutes without it. Database connections, telemetry
and calls to other services can keep the service awake. The first request
wakes it after a short delay.

### Does Render scale to zero?

Only on the Free plan: a Free web service spins down after 15 minutes without
inbound traffic and takes about a minute to start again. Paid instances don’t
spin down. See [Does Render sleep?](/articles/does-render-free-tier-sleep)

### Does Heroku scale to zero?

Only Eco dynos sleep: an Eco web dyno sleeps after 30 minutes without web
traffic, and the next request wakes it after a short delay. A Basic dyno, at
$7 a month, runs all the time. See
[Is Heroku free?](/articles/is-heroku-free)

### Does DigitalOcean App Platform scale to zero?

Only in a private preview: you request access from DigitalOcean. Scale to
Zero puts a web service to sleep after an inactivity period you choose, from
10 minutes to 24 hours, counting only traffic through the app’s hostname. A
sleeping component is billed at 10% of its standard price. Outside the
preview, autoscaling keeps at least one container.

### Does AWS App Runner scale to zero?

No. A service always keeps at least its minimum number of provisioned
instances; you pay for the memory of every provisioned instance and the CPU
of the active ones. App Runner is also closed to new customers: AWS points
new users to Amazon ECS Express Mode, and existing customers keep using it
without new features. [AWS App Runner alternatives](/articles/aws-app-runner-alternatives)
compares the replacements.

## Does Gregale scale to zero?

Yes. Gregale can scale an idle HTTP app to zero on every plan. On nodes that
support pausing, an idle microVM normally pauses about a second after the
last request. Paused seconds are free and the app resumes in about a
millisecond. An app busy with [background work](/docs/scale-to-zero)
can keep running. The default timeout is 1 minute on Free and Hobby, 5
minutes on Pro and 10 minutes on Scale. The app may freeze in memory before
parking on disk. In [our five-runtime test](/articles/cold-start-times-by-language),
snapshot restore medians ranged from 50 to 83 ms. Median time to response
headers ranged from 460 to 514 ms, including network time. See [the first request
after an idle hour](/articles/scale-to-zero-without-cold-starts) for the
measurement method. Set [minimum instances](/docs/scaling-policy) to keep
an app warm and pay for the running time.

Most of the platforms above wait minutes before they stop billing, so an app
that gets a request every minute or two never sleeps there. For what that
does to a monthly bill on Cloud Run, Fly.io, Railway, Koyeb, Render and
Gregale, see [the three bills below](#three-monthly-bills-worked-out).

Moving off one of these platforms? See
[Cloud Run alternatives](/articles/cloud-run-alternatives),
[Fly.io alternatives](/articles/flyio-alternatives),
[Railway alternatives](/articles/railway-alternatives),
[Render alternatives](/articles/render-alternatives) and
[Koyeb alternatives](/articles/koyeb-mistral-starter-plan-removed#what-one-api-and-postgres-cost-on-each-host).

## Three monthly bills, worked out

The same small API on each platform, without a database, egress or build minutes. A request
takes 200 ms, and each cell is the lowest bill for a 30-day month at that platform's own prices:

| Workload                                                     | Gregale         | Cloud Run | Fly.io | Railway         | Koyeb, new account | Render            |
| ------------------------------------------------------------ | --------------- | --------: | -----: | --------------- | -----------------: | ----------------- |
| **A.** 1 API, one request a minute, all day                  | $0 on Free      |     $0.00 |  $2.19 | $0 on Free      |      $29.00 on Pro | $0 on Free        |
| **B.** 1 API, a request every second for 3 hours, then quiet | $10.00 on Hobby |     $0.00 |  $0.41 | $0 on Free      |      $29.00 on Pro | $0 on Free        |
| **C.** 5 APIs, each with one request a minute, all day       | $10.00 on Hobby |     $0.00 | $10.95 | $17.45 on Hobby |      $31.95 on Pro | $35.00 on Starter |

- **A:** Gregale bills about 1.75 seconds per request, 21 hours in the month. That is 5.41 of
  Free's 20 GB-RAM-hours. Cloud Run bills request time inside its free tier. On the others the
  app is never quiet for 5 minutes, so it runs all 720 hours, which the free plans of Railway
  and Render still cover.
- **B:** Gregale runs the full 3 hours a day. That uses up Free's 20 GB-RAM-hours on about day 26,
  so it takes Hobby. Fly.io, Koyeb, Railway and Render stop the app a few minutes after the busy
  window.
- **C:** Hobby covers all five apps with 53.3 of its 200 GB-RAM-hours. Fly.io, Railway, Koyeb and
  Render charge for five instances that never sleep.

Cloud Run is $0 in all three because the workloads fit inside its free tier. For one app with a
quiet daily pattern, Fly.io and Railway Free cost cents. Gregale's $10 also includes a managed
Postgres database, which Cloud Run and Fly.io bill separately.

_Prices from each vendor's pricing page on December 25, 2026, without Fly.io's $5 monthly credit.
Assumptions: 264 MB on Gregale Free and 520 MB on Hobby; 1 vCPU and 512 MiB on Cloud Run; a 256 MB
Machine with a 1 GB root file system on Fly.io; 256 MB and 0.05 vCPU on Railway; a nano instance
on Koyeb._

## What keeps an app awake? Four habits, measured

On December 29, 2026 we ran four copies of the same small app on Gregale for eight and a half
minutes, each with one habit, and read the billed seconds. The last column is what other hosts'
docs say about the same habit:

| What was going on                        | Billed on Gregale   | On other hosts                                                                 |
| ---------------------------------------- | ------------------- | ------------------------------------------------------------------------------ |
| Nothing, only our first and last request | 4 of 510 seconds    | Sleeps after 5 to 15 quiet minutes on Koyeb, Railway and Render Free           |
| An uptime check once a minute            | 19 seconds          | Never sleeps on Koyeb, Railway or Render Free; Cloud Run bills only the checks |
| The app sends telemetry every 10 seconds | 4 seconds           | Never sleeps on Railway, which looks at outbound traffic                       |
| One browser tab with a live stream open  | **All 510 seconds** | Billed on Cloud Run too: an open stream is a request that hasn't ended         |

Three things to check in your own app before you count on scale to zero:

- **Look for open streams.** Server-sent events and WebSockets cost the same as steady traffic. One
  forgotten tab keeps the app awake all night. Close idle streams after a few minutes, or let
  [a service hold the connections](/articles/pusher-ably-alternatives-websockets-scale-to-zero).
- **Send telemetry before you answer.** It didn't keep our app awake, but there is another side to
  that: the app was paused, so one of about 50 sends got out. A timer inside an app that sleeps is
  not a schedule. Use a [cron](/docs/crons) for work that has to happen.
- **Don't keep anything in memory.** In a longer run of the same test, the two copies that nobody
  visited for ten minutes were started again from zero. What they remembered was gone. That can
  happen on every host in this list.

In that longer run, the first request after the quiet ten minutes took 0.64 and 0.76 seconds from our
desk. The copies that were awake answered in about half a second, so waking up added 0.1 to 0.3
seconds.

## Why the timing of requests changes the bill

An app has to be silent for minutes before most platforms stop charging. Webhooks, polling
clients, uptime checks and cron jobs often arrive every minute or two, and that keeps the app
awake for the whole month. Two models avoid this: billing only while a request runs, as Cloud Run
does, and pausing between requests, as Gregale does.

Even then, timing matters. We sent the same 8 requests to a 256 MB FastAPI app on Gregale in two
patterns:

| Pattern                                    | Billed seconds | GB-RAM-hours |
| ------------------------------------------ | -------------: | -----------: |
| Two groups of 4 requests, 30 seconds apart |             14 |     0.001003 |
| Two groups of 4 requests, back to back     |              8 |     0.000573 |

The second pattern cost 43% less, because four requests shared one pause. The
[raw data](/research/intermittent-fastapi-cost-2026-11-24) is public. The advantage ends when
traffic never stops: at a steady two requests a second, a small fixed-price machine costs less
than any metered plan. An API with Postgres that is busy all month comes to
[$18.54 on Gregale Hobby](/research/paas-intermittent-api-cost-model-2026-11-25), more than on
Fly.io, Railway or Render.

## What we verified

Each platform’s docs on December 25, 2026. We didn’t deploy to the other platforms
for this page, so wake times are the ones their docs state; where a platform
publishes none, the table says so. The four habits ran on Gregale only, on December 29,
2026, with 512 MB per app. Gregale’s idle timeouts come from its
plans page, and its restore times from
[cold start times by language](/articles/cold-start-times-by-language).
