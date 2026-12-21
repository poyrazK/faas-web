**Can I host a Discord slash-command bot for free?** Yes. Set an
[Interactions Endpoint URL](https://docs.discord.com/developers/interactions/overview)
and Discord sends each command to your app over HTTPS. The app can sleep between
requests. It must reply or defer within [3 seconds](https://docs.discord.com/developers/interactions/receiving-and-responding),
including the wake and network time.

**Does your bot watch messages, member joins or voice activity?** Use a
[Discord Gateway](https://docs.discord.com/developers/events/gateway) worker.
It keeps a WebSocket open even when nobody runs a command. Gregale Free
supports HTTP interactions. A continuously connected bot on Gregale needs
a worker on Hobby or higher.

[Compare free hosts](#free-hosts-for-a-discord-bot) or
[check the 256 MB wake test](#what-we-measured-on-256-mb).

## Should I use a Discord interactions endpoint or a Gateway bot?

- **A slash command such as `/poll` and its voting buttons** can use one
  public HTTPS endpoint. Discord sends a `POST` for each interaction.
  Start with the [Node.js walkthrough](/articles/discord-bot-interactions-endpoint-serverless)
  or the [runnable starter](https://github.com/gregale-dev/discord-bot-interactions).
- **A bot that watches every new channel message** needs a persistent
  Gateway connection and regular heartbeats. Budget for all 720 hours
  in a 30-day month, even if you expect only a handful of messages.
- **A bot that does both** can receive commands over HTTP and use the
  Gateway for other events. Choose one delivery method for interactions.
  Once you set the URL, the same command will no longer arrive through
  the Gateway. You still need the connected worker for message events.

## How much compute does a Discord bot use?

For one 256 MB instance, Gregale bills 264 MB including 8 MB of overhead.
These estimates assume 30 days, no database, no sidecars and no other usage.

- [100 slash commands a day](/articles/free-discord-bot-hosting-24-7?estimate=http-100-1.75-256-app#hosting-cost)
  at 1.75 billed seconds each use **0.38 GB-RAM-hours**.
  That fits the 20 included on Free. This example borrows the average
  running time from [eight isolated FastAPI requests](/research/intermittent-fastapi-cost-2026-11-24).
  Replace it with your own billed time. The time an instance runs
  includes the delay before pausing and can exceed the time a user waits.
- [One always-on Gateway bot](/articles/free-discord-bot-hosting-24-7?estimate=worker-0-0-256-app#hosting-cost)
  uses **185.63 GB-RAM-hours**. The calculation is
  `720 × (256 + 8) ÷ 1,024 = 185.625`. A single 256 MB worker fits the
  200 GB-RAM-hours included on Hobby at $10 a month. Raising the memory to
  512 MB takes the same worker to 365.63 GB-RAM-hours, or about $18.28
  with compute overage at [published prices](/docs/plans).

## Free hosts for a Discord bot

| Free plan                                                                             | Slash-command bot (endpoint)                                                                                         | Gateway bot, all month                                                                                           | The catch                                                                                                                      |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Gregale Free**                                                                      | Yes, for HTTPS interactions. Test the first response after idle on 256 MB.                                           | No. Free is HTTP only and a 24/7 worker exceeds its compute allowance.                                           | 1 app with 256 MB, HTTP only, requests up to 30 seconds                                                                        |
| [Cloudflare Workers Free](https://developers.cloudflare.com/workers/platform/limits/) | Yes. [Discord’s tutorial](https://docs.discord.com/developers/tutorials/hosting-on-cloudflare-workers) uses Workers. | A request handler alone cannot maintain the Gateway session all month.                                           | 100,000 requests a day and 10 ms of CPU time per request                                                                       |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby)                                   | Yes, with an HTTP function for a personal project.                                                                   | A function ends. A [Daemon](https://vercel.com/docs/daemons) consumes provisioned memory for every hour it runs. | Check the monthly memory and CPU quotas before choosing a Daemon.                                                              |
| [Render Free](https://render.com/docs/free)                                           | Only while awake. A free web service spins down after 15 minutes without inbound traffic.                            | An outbound Gateway connection alone does not keep a free web service awake.                                     | A wake takes about a minute, beyond Discord’s deadline.                                                                        |
| PythonAnywhere Beginner                                                               | Yes, as a Flask web app; `discord.com` is on the free allowlist for follow-up messages                               | No: always-on tasks are for paid accounts, though `gateway.discord.gg` is on the allowlist                       | The web app expires after 1 month, and outbound HTTP(S) goes only to allowlisted sites                                         |
| [Railway Free](https://docs.railway.com/pricing/free-plan)                            | Yes, subject to wake time after 5 to 10 minutes without outbound traffic.                                            | Outbound WebSocket traffic keeps a small bot awake within the usage allowance.                                   | The $5 monthly credit covers compute, storage and egress together.                                                             |
| [Fly.io Free](https://fly.io/changelog/introducing-the-free-plan/)                    | Yes, with a Machine kept running.                                                                                    | A small always-on Machine can fit the $5 monthly allowance.                                                      | [Adding a card](https://fly.io/pricing/) unlocks the recurring allowance. At the threshold the account moves to Pay As You Go. |
| Oracle Cloud Always Free                                                              | Yes                                                                                                                  | Yes: a VM of your own                                                                                            | Oracle may reclaim an instance whose CPU and network use (and memory, on Arm) stay under 20% for 7 days, as a quiet bot’s do   |
| GitHub Actions                                                                        | No                                                                                                                   | No: a job stops after 6 hours                                                                                    | GitHub’s terms rule out using hosted runners for anything unrelated to the repository’s software                               |

A CPU limit, a response deadline and a compute allowance answer different
questions. Cloudflare’s 10 ms measures CPU work on a request. Discord’s
3 seconds cover elapsed time until the first response. Gregale’s monthly
allowance depends on [running time and memory](/pricing#free-api-compute).

## Where Gregale fits

Gregale Free includes 1 app with 256 MB and 20 GB-RAM-hours a month.
The default idle timeout is 1 minute on Free. The host allows a request
to take up to 30 seconds, but Discord still needs an initial response
within 3 seconds. For a long task, defer promptly and send the result
later. A [background worker](/docs/multi-service) runs continuously and
requires a paid plan.

### What we measured on 256 MB

On November 28, 2026, we ran the [Discord starter at 256 MB](https://github.com/gregale-dev/discord-bot-interactions/blob/5b0200a16ee517c216859adea503674a1800d692/README.md#what-we-measured).
That matches the memory available on Gregale Free. The test record
does not identify the account plan. We sent a simulated Discord `PING`
and timed the first byte of the `PONG` on Gregale.

- **After 11 minutes idle**, the instance was running 95 ms into the
  wake from a snapshot. It sent the first byte at **161 ms**.
- **Without a snapshot**, the first byte took **1.3 seconds**.

These are individual observations. Discord still has to receive the
response over the network. Test your own slash command after idle and
after a fresh deploy before relying on the deadline.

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

The same bot used 68 MB of memory in the separate
[November 27 test](/articles/discord-bot-interactions-endpoint-serverless#what-we-measured).
That figure describes usage while serving. The November 27 report does
not specify the configured memory or billing plan.

[Download the timing summary and sources (JSON)](/examples/discord-interactions-timings.json)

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

Gregale publishes this comparison. On December 14, 2026 we checked
Discord’s delivery rules, Gregale’s [plans](/docs/plans), Cloudflare’s
limits and the hosting policies linked in the table for Railway, Render,
Fly.io and Vercel. We tested only Gregale. All the timings above came
from simulated requests.

For PythonAnywhere, we checked the [allowlist](https://www.pythonanywhere.com/whitelist/)
and [free account features](https://help.pythonanywhere.com/pages/FreeAccountsFeatures/)
on December 4. On December 14 we also checked [Oracle’s idle VM policy](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm),
[GitHub Actions job limits](https://docs.github.com/en/actions/reference/limits)
and [GitHub’s runner terms](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features).
