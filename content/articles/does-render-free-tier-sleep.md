**Yes. Render spins down a Free web service after 15 minutes without inbound
traffic, and the next request spins it back up, which takes about a minute.**
While it starts, browsers see a Render loading page. Paid instances don’t spin
down; the cheapest costs $7 a month for 512 MB of RAM and 0.5 CPU. A keep-alive
ping works for one Free service, but every service you keep awake spends the
workspace’s 750 free instance hours.

_Gregale publishes this page. Render’s behavior comes from its own
[Free tier docs](https://render.com/docs/free) and
[pricing page](https://render.com/pricing), checked on December 2, 2026. The
Gregale wake times are our own measurements from December 1, 2026, described
in [cold start times by language](/articles/cold-start-times-by-language)._

## What Render does to a Free web service

| What                    | Render Free web service                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| When it sleeps          | After 15 minutes with no inbound HTTP requests or WebSocket messages                        |
| What wakes it           | The next HTTP request or new WebSocket connection                                           |
| How long the wake takes | About one minute, by Render’s own figure; browsers get a loading page meanwhile             |
| Running hours           | 750 Free instance hours per workspace per month; a spun-down service doesn’t use them       |
| When the hours run out  | Render suspends all Free web services in the workspace until the next month                 |
| Local files             | Lost on every spin-down, restart and redeploy; Free services can’t attach a persistent disk |
| Free Postgres           | Expires 30 days after creation; 14 days to upgrade, then Render deletes it                  |
| Other limits            | One instance only; Render may restart a Free service at any time                            |

Two details are easy to miss:

- **Upgrading your workspace plan doesn’t remove these limits.** They belong to
  the service’s compute plan. Move the service itself to a paid instance.
- **Crawlers can see “disallow all” while it sleeps.** While a Free web service
  is spun down, Render answers requests for `/robots.txt` itself with a
  standard disallow-all response, without waking the service. If you host a
  public site on Render Free, a search crawler that checks `robots.txt` at the
  wrong moment is told not to crawl it.

## What the minute-long wake breaks

A person in a browser sees the loading page and usually waits. Machines don’t:

- **Webhooks.** Senders give up long before a minute. Discord expects an
  interaction answer within
  [3 seconds](/articles/discord-bot-interactions-endpoint-serverless), so a
  sleeping bot misses the first command after every quiet spell.
- **API calls from your frontend.** The first request after a quiet spell
  hangs for a minute or hits the client’s timeout, and the user sees an error
  instead of the loading page.
- **Anything kept on local disk.** An uploaded file or a SQLite database is
  gone after the spin-down. Keep it in a database or object storage.

## How to stop a Render app from sleeping

1. **Move the service to a paid instance.** It stays up, with no spin-down
   and no wake. At $7 a month for 512 MB, it’s the simplest fix if you’re
   happy on Render and the app gets traffic through the day.
2. **Ping it every 10 to 14 minutes.** An uptime monitor or a cron job that
   requests the app keeps it awake. Do the math first: one service awake all
   month uses up to 744 of the 750 hours, so a second one kept awake runs the
   workspace out about halfway through the month, and then every Free service
   is suspended. Render also says not to use Free instances for production.
3. **Make the wait visible.** If you stay on Free, have your frontend retry
   the first request with a “starting up” message instead of failing.
4. **Use a platform that wakes fast.** Some hosts also stop idle apps but
   bring them back in under a second, so there’s nothing to keep awake.

## Gregale also sleeps, but the wake takes milliseconds

Gregale parks an idle app too: after 1 minute without requests on Free and
Hobby, 5 minutes on Pro and 10 minutes on Scale, and you can change that per
app. The
difference is what a wake is. A parked app is a memory snapshot on disk, taken
right after the app first became ready, and the next request restores it
instead of booting it.

| Five test apps on Gregale, December 1, 2026 | Restore from snapshot | First answer seen by a client |
| ------------------------------------------- | --------------------: | ----------------------------: |
| Go (`net/http`)                             |                 50 ms |                        460 ms |
| Node.js 24 (Express 4)                      |                 68 ms |                        487 ms |
| Bun (Hono)                                  |                 68 ms |                        484 ms |
| Python (FastAPI on uvicorn)                 |                 83 ms |                        500 ms |
| Java 25 (Spring Boot 4)                     |                 78 ms |                        514 ms |

The first answer was measured from a laptop about 170 ms from the region, on
a new TLS connection; an app that was already running took about 310 ms to
answer the same request. So a parked app answered about 150 to 200 ms slower
than a running one. That’s fast enough for a webhook or an API call, and you
don’t need a ping to hide it. Parked time isn’t billed.

What doesn’t change: like Render, a parked Gregale app loses what it kept in
memory and on local disk. See
[what breaks when an app scales to zero](/articles/what-breaks-when-app-scales-to-zero).

## Render Free or Gregale Free?

|                  | Render Free                                  | Gregale Free                                      |
| ---------------- | -------------------------------------------- | ------------------------------------------------- |
| RAM              | 512 MB                                       | 256 MB                                            |
| Apps             | No cap in the Free docs; all share the hours | 1                                                 |
| Running time     | 750 instance hours a month                   | 20 GB-RAM-hours, roughly 75 to 80 hours at 256 MB |
| Sleeps after     | 15 minutes idle                              | 1 minute idle                                     |
| Wake             | About a minute                               | Under 100 ms restore in our test                  |
| When it runs out | Free services suspended to month end         | Free stops at its allowance                       |

Render’s Free tier gives you more RAM and far more running hours, which suits
an app that is busy for long stretches. Gregale’s Free plan suits an app that
is idle most of the time and needs to answer quickly when someone shows up:
it only counts the minutes it actually runs. Gregale’s paid plans start at
$10 a month for 512 MB and 200 GB-RAM-hours, and they still scale to zero.

## When to stay on Render

- **Your app has steady traffic all day.** Then it rarely sleeps anyway, and a
  $7 always-on instance has a fixed, predictable price.
- **Your app keeps state in memory**, like long-lived WebSocket rooms or an
  in-process cache it can’t rebuild. An always-on instance never loses it to
  a sleep.
- **You use Render’s other services** and want them in one place.

If none of these apply, [Render alternatives](/articles/render-alternatives)
compares other platforms on free plans, prices and idle billing.

## What we verified

Render’s spin-down, wake time, hours, Postgres expiry and `robots.txt`
behavior come from Render’s docs on December 2, 2026, and its prices from its
pricing page on the same day. We did not time a Render wake ourselves; “about
a minute” is Render’s own figure. The Gregale numbers are from five test apps
measured on December 1, 2026, with three cold boots and ten restores each.
