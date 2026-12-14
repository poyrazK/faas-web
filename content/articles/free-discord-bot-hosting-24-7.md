**Can I host a Discord bot on Gregale Free?** Yes, if it receives slash
commands, buttons or modals over HTTPS and stays within the monthly allowance.
Free includes one 256 MB HTTP app and 20 GB-RAM-hours. Discord needs a reply
or a deferral within 3 seconds, including the time it takes the app to wake.

A Gateway bot holds a WebSocket open around the clock. It needs a continuously
running process. Compare the always-on options below if your bot listens for
messages or voice events.

_Gregale publishes this page. Discord’s rules come from its
[interactions overview](https://docs.discord.com/developers/interactions/overview),
[receiving and responding](https://docs.discord.com/developers/interactions/receiving-and-responding)
and [Gateway](https://docs.discord.com/developers/events/gateway) docs, checked
on December 4, 2026, as were Railway’s
[Free plan](https://docs.railway.com/pricing/free-plan), Fly.io’s
[pricing](https://fly.io/docs/about/pricing/) and PythonAnywhere’s
[allowlist](https://www.pythonanywhere.com/whitelist/) and [free account features](https://help.pythonanywhere.com/pages/FreeAccountsFeatures/). The other hosts’
limits come from their own docs, as checked for our pages on
[free Telegram bot hosting](/articles/free-telegram-bot-hosting-24-7) and
[Vercel](/articles/can-vercel-run-python-go-docker) (December 3) and
[Render’s free tier](/articles/does-render-free-tier-sleep) (December 2).
Gregale’s come from its [plans page](/docs/plans), and its numbers from a
test we ran on December 4._

## Gateway or endpoint decides it

Discord delivers interactions in one of two ways, and its docs call them
mutually exclusive:

- **The Gateway.** The bot opens a WebSocket to Discord and keeps it open,
  sending a heartbeat on a timer. This is the default, and what discord.js and
  discord.py use. The connection has to stay up, so the process runs all the
  time. A bot that reacts to messages, members joining, presence or voice
  needs it.
- **An Interactions Endpoint URL.** You set a public HTTPS URL in the
  Developer Portal, and Discord sends each slash command, button press, menu
  choice or modal submission there as a `POST`. Nothing runs in between.

The endpoint has one hard rule: the first response must reach Discord within
3 seconds of the event, or Discord invalidates the interaction’s token and the
user sees an error. Telegram repeats a webhook that fails and keeps updates for
24 hours; a Discord interaction gets one chance. So on a host that sleeps, the
wake has to fit inside those 3 seconds too. Our
[endpoint guide](/articles/discord-bot-interactions-endpoint-serverless) has
the complete Node.js bot, with no dependencies, and how to connect it.

## Free hosts for a Discord bot

| Free plan                | Slash-command bot (endpoint)                                                                                 | Gateway bot, all month                                                                                                      | The catch                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Gregale Free**         | Yes, for HTTPS interactions. Test the first response after idle on 256 MB.                                   | No. Free is HTTP only and a 24/7 worker exceeds its compute allowance.                                                      | 1 app with 256 MB, HTTP only, requests up to 30 seconds                                                                      |
| Cloudflare Workers Free  | Yes: Discord’s own tutorial hosts a bot on Workers; 100,000 requests a day                                   | No: a Worker runs only while it handles a request                                                                           | 10 ms of CPU time per request                                                                                                |
| Vercel Hobby             | Yes: a Node.js, Python or Go function                                                                        | For about a week: a Daemon (in beta) bills 2 GB of provisioned memory every hour it runs, and Hobby includes 360 GB-hours   | 4 hours of Active CPU and 1 million invocations a month                                                                      |
| Render Free              | Only while awake: after 15 minutes idle the next command waits about a minute, far past the 3 seconds        | Only if an outside ping keeps it awake, since the Gateway connection is outbound; one service fits 750 free hours           | The bot must also serve HTTP for the ping, and it loses local files at each spin-down                                        |
| PythonAnywhere Beginner  | Yes, as a Flask web app; `discord.com` is on the free allowlist for follow-up messages                       | No: always-on tasks are for paid accounts, though `gateway.discord.gg` is on the allowlist                                  | The web app expires after 1 month, and outbound HTTP(S) goes only to allowlisted sites                                       |
| Railway Free             | Yes, but it sleeps after 5 to 10 minutes without outbound traffic, and Railway doesn’t say how fast it wakes | Yes, if small: the Gateway connection is outbound traffic, so the bot never sleeps; $5 covers 500 MB or 0.25 vCPU all month | Services stop until the next billing cycle when the $5 runs out                                                              |
| Fly.io Free plan         | Yes, with one Machine kept running                                                                           | Yes: Fly prices “a Discord bot … running 24/7” on a 256 MB Machine at $2.21 a month, of the $5                              | $5 a month needs a card ($1 once, for 7 days, without one); past $5 the whole month is billed                                |
| Oracle Cloud Always Free | Yes                                                                                                          | Yes: a VM of your own                                                                                                       | Oracle may reclaim an instance whose CPU and network use (and memory, on Arm) stay under 20% for 7 days, as a quiet bot’s do |
| GitHub Actions           | No                                                                                                           | No: a job stops after 6 hours                                                                                               | GitHub’s terms rule out using hosted runners for anything unrelated to the repository’s software                             |

Three things the table doesn’t show:

- **The 3 seconds include the wake.** Answering with type `5`, a deferred
  response, buys 15 minutes for the real reply, but the process must be up to
  send it. A host that starts a container or a stopped VM on the first request
  spends part of the 3 seconds before your code runs.
- **Railway and Render count different traffic.** Railway puts a service to
  sleep when it stops sending traffic, and says a bot holding a WebSocket
  stays awake. Render spins a free service down when nothing comes in, and a
  Gateway connection the bot opened doesn’t count, so a Gateway bot there
  needs an HTTP route and outside pings.
- **Railway’s $5 pays for everything at once.** It covers 500 MB of memory or
  0.25 vCPU running all month, not both, and egress comes out of it too. A
  small bot fits; one that caches whole servers in memory runs out before the
  month ends.

## Where Gregale fits

A slash-command bot fits the Free plan: 1 app with 256 MB and 20 GB-RAM-hours
a month, and requests can take up to 30 seconds. The default idle timeout is 1 minute on Free.
A parked app holds no resident memory. Discord’s 3-second deadline still
applies even when your host allows a longer request.

### What we measured on 512 MB

**The timings below come from a 512 MB instance.** Free has 256 MB, so
these results cannot establish its response time.

On December 4, 2026 we deployed the bot from
[gregale-dev/discord-bot-interactions](https://github.com/gregale-dev/discord-bot-interactions),
on a 512 MB instance, with a test key pair we generated instead of a real
Discord app. We parked it before each command and signed every request the
way Discord does:

- **Inside Gregale:** 4 wakes restored the snapshot in 51 to 68 ms and sent
  the first byte of the `pong` 164 to 197 ms after the command reached
  Gregale, by the app’s wake timeline.
- **From a laptop in Istanbul:** 9 commands to the parked app took 0.62 to
  0.74 seconds end to end, against 0.47 to 0.50 seconds once it was running.
  About 0.31 seconds of each was opening the connection and TLS to the app in
  Quebec. We didn’t measure from Discord’s servers.
- **The checks Discord runs:** a `PING` got `{"type":1}`, and a request with
  a bad signature got `401`.

The same bot used 68 MB of memory in our
[endpoint guide](/articles/discord-bot-interactions-endpoint-serverless).

A Gateway bot runs on Gregale as a worker: a service without `ports:` in a
[project](/docs/multi-service) runs all the time and is billed for every hour.
Gregale meters 8 MB of overhead per instance. At 256 MB, the calculation is
`(256 + 8) / 1024 × 720`. A 256 MB worker running a 30-day month uses about
185.6 GB-RAM-hours, inside the
200 that Hobby includes for $10 a month. You can also split the bot: commands
on the endpoint, scaling to zero, and a small worker only for the Gateway
events you need.

## What to get right on any host

- **Verify every request.** Check `X-Signature-Ed25519` against the
  timestamp in `X-Signature-Timestamp` followed by the raw body, and answer
  `401` when it fails. Discord won’t save the endpoint URL until this and the
  `PING` reply work.
- **Answer `PING` with `{"type":1}`.** Discord sends one when you save the
  URL.
- **Defer slow work.** Answer with type `5` within 3 seconds, then edit the
  reply through the interaction’s webhook. The token lasts 15 minutes.
- **Keep the bot token off the endpoint.** The endpoint needs only the
  public key. The bot token is for registering commands from your machine.
- **One way at a time.** Once the endpoint URL is set, interactions stop
  arriving over the Gateway, so a bot that also listens for them there stops
  seeing them.

## What we verified

Discord’s, Railway’s, Fly.io’s and PythonAnywhere’s docs on December 4, 2026;
the other hosts’ limits on the dates above. We didn’t deploy a bot to the
other hosts for this page. Gregale’s plans are from its plans page on
December 4, and the wake times from our own test that day, after which we
deleted the test app. The bot’s memory use is from our
[endpoint guide](/articles/discord-bot-interactions-endpoint-serverless),
measured on November 27, 2026.
