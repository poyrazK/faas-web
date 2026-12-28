**Hosting a remote MCP server that answers up to 10,000 tool calls a day
costs $0 to $10 a month on the common platforms. Cloudflare Workers, Vercel
Hobby, Railway Free and Render Free fit it in a free tier, each with a catch.
Google Cloud Run costs $1.44 at most, Fly.io about $2, Render Starter $7 and
Gregale Hobby $10.** Hosts that only run MCP servers often charge per call: the
same 10,000 a day costs about $20 a month on Manufact, and thousands on Arcade.

The price matters less than two other things: what the free tier makes you
give up, and how long the first call after a quiet spell waits. We measured
that on Gregale. A call that found the server parked as a snapshot got its
first answer about 230 ms later than one that found it running.

_Gregale publishes this page. Every price and limit comes from that vendor's
own pricing page or docs, read again on December 24, 2026. The latency and
billing numbers are from our own tests on December 1 and December 24, 2026,
described below._

## What a month costs

The same small MCP server on each platform. Each tool call comes from a client
that has just connected, so it takes three HTTP requests. That is what
FastMCP 4.2's client sent in our test: `server/discover`, `tools/call` and
`tools/list`. An older client sends `initialize`, `initialized` and the call. A
client that stays connected sends one request per call, so these are the
higher numbers.

The tool waits about half a second on another API and uses a few milliseconds
of CPU per request. Calls are spread evenly over 30 days: one every 14.4
minutes at 100 a day, every 86 seconds at 1,000 and every 8.6 seconds at
10,000. Each platform runs its smallest instance that fits. Egress, databases
and build minutes are left out.

### General platforms

| Platform                    | 100 calls a day | 1,000 calls a day | 10,000 calls a day | The catch                                                                                                     |
| --------------------------- | --------------: | ----------------: | -----------------: | ------------------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers** Free |              $0 |                $0 |                 $0 | 10 ms of CPU per request, and the server is written for the Workers runtime                                   |
| **Vercel** Hobby            |              $0 |                $0 |                 $0 | 1 million invocations a month, and 10,000 calls a day uses 900,000; past it you usually wait 30 days          |
| **Google Cloud Run**        |              $0 |                $0 |        up to $1.44 | Needs a Google Cloud billing account                                                                          |
| **Fly.io** (256 MB Machine) |             ~$1 |             $2.19 |              $2.19 | Stops only after several idle minutes, so at 1,000 calls a day it never stops                                 |
| **Railway** Free            |              $0 |                $0 |                 $0 | $5 of usage a month and at most 0.5 GB of memory; the server sleeps and wakes on a request                    |
| **Railway** Hobby           |              $5 |                $5 |                 $5 | The $5 includes $5 of usage, which covers a 256 MB server that never stops                                    |
| **Render** Free             |              $0 |                $0 |                 $0 | 750 instance hours a month cover one always-awake service; after 15 idle minutes, a call waits about a minute |
| **Render** Starter          |              $7 |                $7 |                 $7 | Always on, never scales to zero                                                                               |
| **Gregale** Hobby           |             $10 |               $10 |                $10 | MCP hosting needs Hobby or above; the $10 covers 5 apps                                                       |

### Hosts that only run MCP servers

| Host                          | 100 calls a day | 1,000 calls a day | 10,000 calls a day | How it charges                                                                                                             |
| ----------------------------- | --------------: | ----------------: | -----------------: | -------------------------------------------------------------------------------------------------------------------------- |
| **FastMCP Gateway**, personal |              $0 |     not published |      not published | Free for one developer; the page names no call limit and no team price                                                     |
| **Manufact**                  |              $0 |                $0 |                $20 | $0.10 per 1,000 tool calls; Free includes $5 of credits a month, pay-as-you-go includes $10                                |
| **Alpic**                     |              $0 |               $50 |        $65 to $155 | Free covers 10,000 requests a month, Pro 200,000 for $50, then $150 per million; the range is one or three requests a call |
| **Arcade Deploy**, Team       |             $55 |              $325 |             $3,025 | $25 a month plus $0.01 per tool call; larger plans have discounts                                                          |

What you get for the higher price is sign-in, tool-call analytics and help with
the ChatGPT and Claude directories. Glama also hosts servers, but shows its
prices only after you sign in. [MCP server hosting compared](/articles/mcp-server-hosting)
covers what each host runs and who it suits.

## What the first call after a quiet spell waits for

| Platform               | When an idle server stops costing money                                                                                        | The first call after that waits for                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers** | It never runs between requests; you pay per request and CPU                                                                    | An isolate, not a VM or container: Cloudflare says this eliminates VM cold starts                  |
| **Vercel**             | When the last in-flight request finishes                                                                                       | A function instance to start when none is running                                                  |
| **Google Cloud Run**   | When the last request finishes (request-based billing)                                                                         | A container instance to start when none is running                                                 |
| **Fly.io**             | Several minutes after the last request, when Fly Proxy stops or suspends the Machine                                           | About 2 seconds or more from stopped, a few hundred milliseconds from suspended                    |
| **Render** Free        | 15 minutes without inbound traffic                                                                                             | About a minute to spin back up                                                                     |
| **Gregale**            | When the VM pauses: about a second after the last request with `pause: between_requests`, a few seconds by default in our test | Measured: nothing extra when paused; about 60 ms after a minute idle; about 230 ms from a snapshot |

Cloudflare, Vercel and Cloud Run don't publish a typical start time for an
MCP server; how long it takes depends on your code and its dependencies.

## Platform by platform

### Cloudflare Workers

The Workers Free plan allows 100,000 requests a day with 10 ms of CPU per
request. At 10,000 calls a day this server sends 30,000, so it stays free if
each request stays under 10 ms of CPU. The Paid plan is $5 a month with 10
million requests and 30 million CPU milliseconds included, and no charge for
time spent waiting on another API. Cloudflare's MCP templates use
`createMcpHandler` from its Agents SDK, which is stateless and needs no Durable
Object; a server that keeps state in a Durable Object is billed for it
separately. The catch is the runtime: the server runs on Workers, not as a
normal Node.js, Python or Go process.

### Vercel

Vercel bills functions by Active CPU, provisioned memory while a request is in
flight, and invocations. Hobby includes 4 hours of Active CPU, 360 GB-hours of
memory and 1 million invocations a month, and its functions always get 2 GB.
At 10,000 calls a day this server uses about 900,000 invocations, 90
GB-hours and under 2 hours of CPU, so it stays on Hobby. An older client that
also lists tools sends four requests, 1.2 million a month, which is too many.
Past the allowance you usually wait until 30 days have passed. Pro is $20 a
month with $20 of usage credit, which covers this server at every volume here. A function may run 300 seconds by default, up to 800 on Pro.

### Google Cloud Run

With request-based billing, Cloud Run charges $0.000024 per vCPU-second and
$0.0000025 per GiB-second while at least one request is in flight, rounded up
to 100 ms, plus $0.40 per million requests. The first 180,000 vCPU-seconds,
360,000 GiB-seconds and 2 million requests each month are free. At 1 vCPU and
512 MiB, if each of the three requests is rounded up on its own, a session
bills 0.8 seconds and 10,000 calls a day bill 240,000 vCPU-seconds, of which
60,000 are paid: $1.44 at most. A client that stays connected sends one
request per call, and then the whole month fits in the free tier. Cloud Run accepts any container that serves
Streamable HTTP and keeps it private unless you allow unauthenticated calls.

### Fly.io

A shared-cpu-1x Machine with 256 MB costs $2.19 a month, billed by the second
while it runs. With autostop, Fly Proxy stops or suspends it once the app has
been idle for several minutes, and a stopped Machine is billed only for its
root filesystem at $0.15 per GB a month. At 1,000 calls a day there are only 86
seconds between calls, so the Machine runs all month. At 100 a day it stops
between most calls and runs roughly a third of the time.

### Render

Render Free web services spin down after 15 minutes without inbound traffic
and take about a minute to spin back up. A workspace gets 750 Free instance
hours a month, enough for one service that never sleeps. At 100 calls a day the
gaps are 14.4 minutes, so this server never spins down. Render Starter, $7 a
month for 512 MB, runs all the time.

### Railway

Railway bills memory at about $10 per GB a month, so a 256 MB server that never
stops uses about $2.50, and the few milliseconds of CPU per call add cents.
Free and Hobby both include $5 of usage a month. On Free, services sleep and
wake on a request. Hobby costs at least $5.

### Gregale

Gregale bills each second an instance runs, at its RAM plus 8 MB, with CPU
included. About a second after the last request, an idle instance pauses in
memory, and paused seconds are not billed. Gregale Hobby is $10 a month with
200 GB-RAM-hours included, and MCP hosting is in beta on Hobby, Pro and Scale.
`gregale mcp server deploy` checks each new version as an MCP client before it
takes traffic, and a tool call may run up to 1 minute on Hobby, 5 on Pro and 15
on Scale. At the rates we measured below, a 256 MB server answering 10,000
calls a day stays well inside Hobby's allowance.

## What we measured on Gregale

We deployed the Node starter from `gregale mcp server init` with
`gregale mcp server deploy --size small` (256 MB), set its idle timeout to
Hobby's 1 minute, and called it from a laptop about 170 ms away from the
region. Every sample opens a new TLS connection and runs a full session:
`initialize`, `initialized` and a `tools/call`. Deploying it took 67 seconds.

| Server state before the call            | Samples | First answer (`initialize`), median | Whole session, median |
| --------------------------------------- | ------: | ----------------------------------: | --------------------: |
| Running (calls 3 seconds apart)         |      10 |                              336 ms |                1.11 s |
| Paused (20 seconds since the last call) |       6 |                              335 ms |                1.12 s |
| Idle past its 1-minute timeout          |       5 |                              399 ms |                1.13 s |
| Parked as a snapshot                    |      11 |                              563 ms |                1.30 s |

Most of each number is the network: a round trip to the region took about 170
ms, and every request needs one. On Gregale's side, the wake timeline
(`gregale app wake-timeline`) of the 11 wakes from a snapshot showed a median
restore of 69 ms (51 to 92 ms), the server running 104 ms after the call
arrived, and the first byte of the answer leaving at 260 ms.

What each session was billed, read from the MB-seconds that
`gregale billing usage --json` reports for the app, at 256 MB plus 8:

| Calls                                                      | Default settings | With `pause: between_requests` |
| ---------------------------------------------------------- | ---------------: | -----------------------------: |
| 9 seconds apart (20 sessions each)                         |  3.9 s a session |                2.0 s a session |
| 90 seconds apart, past the idle timeout (5 and 4 sessions) |  5.4 s a session |                3.5 s a session |

A request-serving app with no `pause` setting pauses only once a second goes by
in which it used at most 10 ms of CPU and sent and received at most 512 bytes.
`pause: between_requests` in `gregale.yaml` pauses it about a second after
every request instead, which suits an MCP server that does nothing between
calls:

```yaml
lifecycle:
  pause: between_requests
```

At 10,000 calls a day, those rates come to about 86 GB-RAM-hours a month with
default settings and about 45 with `pause: between_requests`, both inside
Hobby's 200. Our tool answered at once; a tool that waits half a second on
another API adds about 11 GB-RAM-hours at that volume.

**A Python server cost about the same.** On December 24 we repeated the billing
test with a [FastMCP server](/articles/host-python-fastmcp-server) at the same
size and default settings. Twenty clients connected about ten seconds apart,
each listed the tools and called one. Gregale counted 60 requests and billed
2.2 seconds a client. At 10,000 calls a day that is about 48 GB-RAM-hours a
month.

## Things that change the bill more than the price list

- **An open stream.** A client can keep one connection open to hear about
  changes: a `GET` stream in older protocol versions, `subscriptions/listen`
  since 2026-07-28. An open stream is a request in flight, so platforms that
  bill by time bill it for as long as the client stays connected, and it keeps
  Fly.io and Render awake. If your server never sends messages on its own,
  answer `GET` with 405, as Gregale's Node starter does.
- **Requests per session.** Clients differ: some list tools every time they
  connect, some stay connected for hours. Count what your clients
  send before trusting a per-request free tier.
- **Long tools.** A tool that waits minutes on a model or a search is billed
  for that wait wherever you pay for memory or instance time (Vercel, Cloud
  Run, Fly.io, Gregale), and not on Cloudflare Workers, which bills CPU.
- **Several servers.** Always-on prices multiply: five servers cost $35 a month
  on Render Starter and $10.95 on Fly.io. Manufact's free plan has one project
  and Alpic's Pro plan has two. Gregale Hobby's $10 covers five apps,
  and Cloudflare, Vercel and Cloud Run bill by use either way.

## Which one to pick

- **The lowest bill, and your tools fit the Workers runtime:** Cloudflare
  Workers.
- **You already deploy a Next.js app on Vercel:** add an MCP route there, and
  keep an eye on Hobby's invocation allowance.
- **You are on Google Cloud:** Cloud Run, private by default.
- **A hobby server and a minute's wait is fine:** Render Free.
- **A FastMCP server for yourself, with sign-in included:** FastMCP Gateway.
- **A server you want listed for ChatGPT and Claude users:** Manufact, or Alpic
  if you stay near 200,000 requests a month.
- **Normal Node.js, Python or Go servers, a check before each release, OAuth
  scopes per tool, and several servers on one plan:** Gregale Hobby.

## Sources

Read on December 24, 2026:
[Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Build a remote MCP server on Cloudflare](https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/),
[How Workers works](https://developers.cloudflare.com/workers/reference/how-workers-works/),
[Vercel function pricing](https://vercel.com/docs/functions/usage-and-pricing),
[Vercel function memory](https://vercel.com/docs/functions/configuring-functions/memory),
[Vercel Hobby plan](https://vercel.com/docs/plans/hobby),
[Vercel Pro plan](https://vercel.com/docs/plans/pro-plan),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Fly.io autostop](https://fly.io/docs/launch/autostop-autostart/),
[Fly.io suspend and resume](https://fly.io/docs/reference/suspend-resume/),
[Railway pricing](https://railway.com/pricing),
[Render free instances](https://render.com/docs/free),
[Render pricing](https://render.com/pricing),
[FastMCP Gateway](https://gofastmcp.com/deployment/prefect-horizon),
[Manufact pricing](https://manufact.com/pricing),
[Alpic pricing](https://alpic.ai/pricing),
[Arcade pricing](https://www.arcade.dev/pricing),
[MCP 2026-07-28 changes](https://modelcontextprotocol.io/specification/2026-07-28/changelog).

## Related

- [MCP server hosting compared](/articles/mcp-server-hosting): 15 providers, per-tool permissions and release checks
- [Scale-to-zero pricing in 2026](/articles/which-hosting-platforms-scale-to-zero#three-monthly-bills-worked-out): when Fly.io, Cloud Run, Railway, Koyeb, Render and Gregale stop billing an idle app
- [Host a Python FastMCP server](/articles/host-python-fastmcp-server)
- Reference: [Host an MCP server](/docs/mcp-hosting), [Scale to zero](/docs/scale-to-zero), [Plans](/docs/plans)
