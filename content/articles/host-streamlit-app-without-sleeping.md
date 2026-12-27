**Streamlit Community Cloud puts an app to sleep after 12 hours without traffic, and it has no setting that turns this off.** The next visitor has to click "Yes, get this app back up!" and wait. To avoid that, either pay for a host that never sleeps, such as Hugging Face Spaces on paid hardware, a $7 Render instance or a $5 DigitalOcean service, or use one that wakes so fast nobody notices. On Gregale our test app was running again 99 ms into the wake.

| If you want…                                                               | Use                                                     | What it costs                              |
| -------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------ |
| A public demo that people open now and then                                | [Streamlit Community Cloud](#streamlit-community-cloud) | Free; it sleeps after 12 hours             |
| An app that is always on, for a fixed price                                | [Render or DigitalOcean](#hosts-that-never-sleep)       | $7 or $5 a month with 512 MB               |
| A model demo that needs a GPU or a lot of memory                           | [Hugging Face Spaces](#hugging-face-spaces)             | From $0.03 an hour, plus PRO at $9 a month |
| A dashboard used during the day that opens fast and costs nothing at night | [Gregale](#gregale)                                     | $10 a month for 5 apps                     |
| Heavy work in short bursts                                                 | [Modal](#modal)                                         | Per second, $30 of credits a month         |
| An app inside your company's Google Cloud                                  | [Google Cloud Run](#google-cloud-run)                   | Per use                                    |

_Gregale publishes this page. Every limit and price names its vendor and comes
from that vendor's own docs or pricing page, checked on December 24, 2026. The
Gregale numbers are from our own tests, described below._

## At a glance

| Host                                | When an idle app sleeps                                                  | How it wakes                                         | Cost for a small app                                         |
| ----------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------ |
| **Streamlit Community Cloud**       | After 12 hours without traffic                                           | A visitor clicks "Yes, get this app back up!"        | Free; one private app at a time                              |
| **Hugging Face Spaces** (CPU Basic) | After 48 hours without use                                               | The next visitor restarts it                         | Free hardware, but a new Docker Space needs PRO ($9 a month) |
| **Hugging Face Spaces** (paid CPU)  | Never by default; you can set a sleep time                               | The next visitor restarts it                         | CPU Upgrade: $0.03 an hour (8 vCPU, 32 GB)                   |
| **Render** (Free web service)       | After 15 minutes without inbound traffic                                 | The next request; spinning up takes about one minute | Free, 750 instance hours a month                             |
| **Render** (paid)                   | Never                                                                    | No need to                                           | $7 a month, 512 MB                                           |
| **DigitalOcean App Platform**       | Never                                                                    | No need to                                           | $5 a month, 512 MiB                                          |
| **Google Cloud Run**                | When no request or WebSocket is open, unless you keep a minimum instance | The next request starts a container                  | Per use, with a monthly free allowance                       |
| **Modal**                           | 60 seconds after its last connection closes, by default                  | The next request starts a container                  | Per second; $30 a month of free credits                      |
| **Gregale** (Hobby)                 | Frozen once the last tab closes, parked after 10 minutes                 | The next request restores a memory snapshot          | $10 a month for 5 apps, 200 GB-RAM-hours included            |

## Can you keep a Streamlit app awake with a ping?

Usually not with a simple one. Uptime monitors and `curl` ask for the page and
leave, and that isn't what Streamlit counts as a visit to your script. The page
at `/` is a small static shell. Your code runs only after a browser has loaded
it, opened a WebSocket and asked for a run.

We checked this with Streamlit 1.69.0 on our own machine, with an app that logs
every script run:

| What we sent                             | Script runs |
| ---------------------------------------- | ----------: |
| 5 plain requests to `/`                  |           0 |
| 5 requests to `/_stcore/health`          |           0 |
| A WebSocket connection without a browser |           0 |
| One real browser tab                     |           1 |

So a monitor can report "200 OK" for an app that no visitor could use. We can't
see how Community Cloud counts traffic. Its docs name one way to keep an app
awake: [visit it](https://docs.streamlit.io/deploy/streamlit-community-cloud/manage-your-app).

What people try, and what is known about it:

- **Pushing empty commits.** Since April 2025 a commit
  [no longer wakes a sleeping app](https://discuss.streamlit.io/t/how-to-prevent-the-app-enter-the-sleep-mode/87959).
  An answer in that thread says it still resets the countdown of an app that is
  awake. The docs don't promise it.
- **A scheduled script with a real browser,** such as Playwright, that opens the
  page and clicks the wake button. That is a real visit, and one more thing to
  maintain.
- **A plain uptime monitor.** By our test it never runs your script.

The limit has also become stricter over time: 7 days, then 24 hours on
weekdays, then 12 hours since March 2025. If people depend on the app, plan for
a host without the limit.

## What your users lose when the app stops

Sleep isn't only a wait. Streamlit keeps each visitor's state in the server's
memory:

- **Session state is gone.** Streamlit keeps a dropped session for
  [120 seconds by default](https://docs.streamlit.io/develop/concepts/architecture/session-state),
  and only while the same server process runs.
- **The page can look fine and be out of date.** We restarted the server while a
  tab was open. The page kept showing 2 clicks. The next click showed 1, not 3:
  Streamlit had started a new session without a message.
- **Local files may be gone,** a SQLite file included. See
  [SQLite data lost after a redeploy](/articles/sqlite-data-lost-after-redeploy).

Keep filters in the URL with `st.query_params`, and write anything that matters
to a database when it changes.

## An open tab keeps any Streamlit app awake

A Streamlit page talks to its server over a WebSocket, one per browser tab,
for as long as the tab is open. Hosts that scale to zero treat that connection
as activity:

- **Render** counts WebSocket messages from existing connections as inbound
  traffic, and spins a Free service down only after 15 minutes without any.
- **Google Cloud Run** keeps the instance active and billed while a WebSocket is
  open, and [closes the connection at the request timeout](https://docs.cloud.google.com/run/docs/triggering/websockets):
  5 minutes by default, 60 at most. Raise it, or people get reconnected while
  they work.
- **Modal** keeps one function call open per WebSocket connection, so the
  container stays up until the tab closes, then waits out its idle window.
- **Gregale** counts an open WebSocket as a request in flight. In our test, the
  app kept running three minutes past its 60-second idle timeout while a tab was
  open, and was frozen 11 seconds after we closed it.

So "scale to zero" for Streamlit means "costs nothing once nobody has it open".
A dashboard someone leaves open on a second monitor runs all day, and on a
usage-billed host it bills all day.

## Streamlit Community Cloud

Community Cloud is free and deploys straight from a GitHub repository. Anyone
who can view a sleeping app can wake it. You can keep one private app at a
time; apps deployed from public repositories are public. Each app gets between
[690 MB and 2.7 GB of memory](https://docs.streamlit.io/deploy/streamlit-community-cloud/manage-your-app),
as resources allow, and all apps run in the United States. There is no paid
plan that removes the sleep.

## Hosts that never sleep

A small paid instance is the simplest fix if the app is used all day.

- **Render:** a paid web service is $7 a month with 512 MB and never spins down.
  The next size is $25 with 2 GB. The free tier isn't the answer here: it sleeps
  after 15 minutes, not 12 hours, and takes about a minute to wake.
- **DigitalOcean App Platform:** $5 a month with 512 MiB, or $10 with 1 GiB.

Set the start command to the one [below](#deploy-it), and set the health check
to `/_stcore/health`. Check the memory first: our small app with pandas needed
300 MB with one visitor. Every open tab adds its own data, so an app that loads
large tables won't fit in 512 MB.

## Hugging Face Spaces

Streamlit is no longer a built-in Spaces SDK: you create a Docker Space from
the Streamlit template. Creating a Docker or Gradio Space now requires a paid
plan, PRO at $9 a month for a personal account; static Spaces stay free. The
default CPU Basic hardware (2 vCPU, 16 GB) has no hourly cost and sleeps after
48 hours without use, and the next visitor restarts it.

Paid hardware, such as CPU Upgrade (8 vCPU, 32 GB) at $0.03 an hour, never
sleeps unless you set a sleep time, and a sleeping Space is not billed. Spaces
fit model demos that need a lot of memory or a GPU.

## Modal

You run `streamlit run` inside a container and publish its port with
`@modal.web_server`. Containers stop after 60 idle seconds by default
(`scaledown_window` changes it), and you pay per second: $0.0000131 per
physical core (2 vCPU equivalent) and $0.00000222 per GiB of memory, with a
minimum of 0.125 cores and 128 MiB per container. The Starter plan includes $30
of credits a month. With more than one container, Streamlit's reconnects need
Modal's sticky sessions to reach the same container.

## Google Cloud Run

Google has a [Streamlit quickstart](https://docs.cloud.google.com/run/docs/quickstarts/build-and-deploy/deploy-python-streamlit-service),
so the deploy is simple. Two settings matter. Raise the request timeout to 60
minutes, and turn on session affinity, so a tab that reconnects is likely to
reach the instance that holds its session. The app scales to zero without
visitors, and the first one waits for the container to start and import your
libraries. A minimum instance removes that wait and bills all month.

## Gregale

Gregale runs the app from your repository, with `streamlit run` as the start
command, and pauses or parks it when nobody is connected:

- **While a tab is open**, the app runs and is billed, by plan RAM.
- **When the last tab closes**, the instance is frozen in memory once its idle
  timeout since the last request has passed, or parked on nodes without the
  frozen tier. Frozen instances are not billed, and the next visitor resumes
  one in milliseconds.
- **After 10 minutes frozen**, or sooner when the node needs the memory, it
  parks to a snapshot on disk. The next visitor's request restores it, with the
  process and its imported libraries as they were.

Streamlit needs WebSockets, which Gregale's Free plan does not allow, so it
needs Hobby or above. Hobby is $10 a month for 5 apps with 512 MB each and
includes 200 GB-RAM-hours, about 390 hours of a 512 MB instance with a tab
open. Past that, a paid plan bills $0.05 per GB-RAM-hour, up to its
[spend cap](/docs/billing#spend-cap). For one app that is open around the clock,
a fixed-price instance costs less.

### Deploy it

Three files next to your `app.py`. A `Procfile` gives the start command:

```text
web: streamlit run app.py --server.port $PORT --server.address 0.0.0.0 --server.headless true --browser.gatherUsageStats false
```

`requirements.txt` pins Streamlit and whatever your app imports:

```text
streamlit==1.69.0
```

`gregale.yaml` makes the app public and points health checks at Streamlit's
own health endpoint:

```yaml
access: public
hosting:
  health: /_stcore/health
```

Then deploy:

```bash
gregale deploy --name my-dashboard
```

WebSockets are on by default for apps on Hobby and above. If your app needs a
login, put it in Streamlit (`st.login`) or in front of the app; `access:
public` only means Gregale does not ask visitors for a Gregale API key.

## What we measured

We deployed a small Streamlit app (a slider, a chart from pandas and NumPy, and
a button) on Gregale twice, at 512 MB with a 60-second idle timeout, Hobby's
default:

| Measurement                                                  | November 28, Streamlit 1.67.0 | December 24, Streamlit 1.69.0 |
| ------------------------------------------------------------ | ----------------------------: | ----------------------------: |
| From `gregale deploy` to a verified release                  |                         120 s |                          87 s |
| Restore from a parked snapshot: instance running after       |                        139 ms |                  98 and 99 ms |
| Restore from a parked snapshot: page's first byte sent after |                        232 ms |                156 and 157 ms |
| Extra wait for a visitor when the instance was frozen        |                         0.2 s |                 0.03 to 0.3 s |

"Running after" counts from the start of the wake, and "first byte" from the
moment the request reached Gregale. In December we left the app without traffic
for 13 minutes, twice, and both visits restored it from the snapshot on disk.
The visitor waited about 0.15 seconds longer than for a running app. The last
row is three requests, each after 95 seconds without traffic. We sent them with
a script, which doesn't run Streamlit code, so the December run says nothing
about the first script run.

The November run also covered what happens inside the app:

- **Memory:** 103 MB with no session and 300 MB once a session had loaded
  pandas, so it fits Hobby's 512 MB, not Free's 256 MB.
- **Booting without a snapshot**, as after a configuration change: the
  instance was running at 1.5 seconds and sent the first byte at 1.6 seconds.
- **The first script run:** Streamlit runs your script for each new session.
  After a restore or a cold boot, the first run took about 2.3 seconds, because
  the process imported pandas and Altair for the first time; in a running app
  it took about 0.3 seconds.

We tested from about 160 ms away from the app's region. That distance added
about half a second to every page, awake or not.

For a dashboard that only your team may open, see
[Streamlit with a password and your own database](/solutions/data-dashboards).
For a Gradio demo, [where to host a Gradio demo so it wakes fast](/articles/host-gradio-demo-scale-to-zero)
runs the same comparison without Community Cloud.

## Sources

Checked on December 24, 2026:
[Community Cloud app hibernation and limits](https://docs.streamlit.io/deploy/streamlit-community-cloud/manage-your-app),
[Community Cloud sharing and private apps](https://docs.streamlit.io/deploy/streamlit-community-cloud/share-your-app),
[Streamlit forum on the 12-hour limit](https://discuss.streamlit.io/t/how-to-prevent-the-app-enter-the-sleep-mode/87959),
[Streamlit Session State](https://docs.streamlit.io/develop/concepts/architecture/session-state),
[Hugging Face Spaces overview](https://huggingface.co/docs/hub/spaces-overview),
[Spaces hardware, billing and sleep time](https://huggingface.co/docs/hub/spaces-gpus),
[Streamlit Spaces](https://huggingface.co/docs/hub/spaces-sdks-streamlit),
[Hugging Face pricing](https://huggingface.co/pricing),
[Render pricing](https://render.com/pricing),
[Render free instances](https://render.com/docs/free),
[DigitalOcean App Platform pricing](https://docs.digitalocean.com/products/app-platform/details/pricing/),
[Cloud Run WebSockets](https://docs.cloud.google.com/run/docs/triggering/websockets),
[Cloud Run Streamlit quickstart](https://docs.cloud.google.com/run/docs/quickstarts/build-and-deploy/deploy-python-streamlit-service),
[Modal pricing](https://modal.com/pricing),
[Modal cold starts and scaledown_window](https://modal.com/docs/guide/cold-start),
[Modal WebSockets](https://modal.com/docs/guide/webhooks),
[Modal sticky sessions](https://modal.com/docs/guide/sticky-sessions),
[Gregale plans](/docs/plans),
[Gregale public WebSockets](/docs/networking#public-websockets) and
[How scaling to zero works](/docs/scale-to-zero).
