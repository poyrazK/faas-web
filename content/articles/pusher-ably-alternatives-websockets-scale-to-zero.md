**If Pusher Channels (`$49`/mo Startup for `500` connections) or Ably (`$29`/mo Pro billed annually) costs too much for idle sockets—or your backend sleeps only when nothing holds a WebSocket—five alternatives fit different scales: Cloudflare Durable Objects WebSocket Hibernation, Fastly Fanout, self-hosted Centrifugo/Soketi, AWS API Gateway WebSockets, and Gregale Managed Realtime.**

_Checked against each vendor's pricing and documentation on December 9, 2026._

## Pusher & Ably pricing vs alternatives

| Platform                                     | Entry / Free Tier                                        | Scaling Metric & Cost                                                                                                                                | Edge / Presence / History Maturity                                                                   | App Compute While Idle           |
| -------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------- |
| **Pusher Channels**                          | Sandbox Free: `100` conns, `200,000` msgs/day (`~6M`/mo) | Startup `$49`/mo (`500` conns, `1M`/day); Pro `$99`/mo (`2,000`, `4M`); Business `$299`/mo (`5,000`, `10M`). Fan-out counts 1 publish + N deliveries | GA global pub/sub, presence channels, SDKs                                                           | External SaaS; backend sleeps    |
| **Ably**                                     | Free: `200` conns, `500` MAUs, `6M` msgs/mo              | Pro from `$29`/mo (billed annually); Business from `$349`/mo; MAU-based (high message frequency does not penalize)                                   | GA multi-region, `99.999%` SLO, compliance options                                                   | External SaaS; backend sleeps    |
| **Cloudflare Durable Objects (Hibernation)** | Workers Free: `100k` reqs/day (WebSocket msgs 20:1)      | No duration charge while evicted; ping/pong free (`setWebSocketAutoResponse`)                                                                        | Edge WebSockets (no SSE hibernation; Workers runtime)                                                | `$0` while hibernating           |
| **Fastly Fanout + Compute**                  | Metered with Fastly Compute                              | Billed per connection-minute, messages & bandwidth + Compute                                                                                         | Global edge POPs for WebSocket, SSE & long-polling                                                   | `$0` origin compute              |
| **Centrifugo / Soketi** (self-hosted)        | OSS free software                                        | VPS / container cost `730` h/mo (Pusher-compatible protocol in Soketi)                                                                               | Full self-hosted pub/sub & presence                                                                  | Requires always-on broker server |
| **Gregale Managed Realtime** (Beta)          | Free `$0` has none; Hobby `$10`/mo (`200` conns)         | Hobby `$10` (`200`), Pro `$30` (`1,000`), Scale `$99` (`5,000` conns); no per-connection/message fee beyond egress                                   | Original WebSocket + SSE + callbacks **Beta**; Resumable v2/presence/history per-account **Preview** | `$0` app compute while parked    |

## When Pusher or Ably still win vs when to switch

- **Keep Pusher or Ably** when you need GA presence channels, multi-region global fan-out, client SDKs across mobile/web ecosystems, or strict SLAs (`99.999%` on Ably) without changing how you deploy today.
- **Move to Cloudflare Durable Objects Hibernation** if your app already runs on Cloudflare Workers and holds tens of thousands of quiet WebSockets (not SSE).
- **Move to Soketi or Centrifugo** if you want a Pusher wire-compatible open-source broker under your own infrastructure control (knowing the broker container stays running 24/7).
- **Move to Gregale Managed Realtime** when your HTTP backend already runs on (or is moving to) Gregale paid plans (`Hobby $10`/mo+) and you want WebSocket/SSE termination (`wss://<app-host>/__gregale/realtime/<id>`) included in your app platform bill while your microVM pauses/parks at zero idle compute.

## Limits on Gregale Managed Realtime

- **No Free tier:** Gregale Free serves no WebSockets or Managed Realtime; paid plans start at Hobby (`$10`/mo: `2` endpoints/app, `10`/account, `200` concurrent connections).
- **Beta & Preview scope:** Connection offload, callbacks (`/realtime/connect`, `/realtime/message`, `/realtime/disconnect`), `publish`, and `send` are **Beta**. Resumable v2 cursors, 24h retained history, presence, subscription tickets, and `channel_rules` are **Preview**, released per account.
- **Single region:** Traffic terminates in Beauharnois, Canada (versus global edge POPs on Ably, Pusher, Fastly, and Cloudflare).

See [Managed realtime docs](/docs/realtime) and [WebSocket & SSE offload compared](/articles/websocket-hibernation-fastly-fanout-pushpin-alternatives).

## Sources

Checked December 9, 2026: [Pusher Channels pricing](https://pusher.com/channels/pricing), [Ably pricing](https://ably.com/pricing), [Cloudflare Durable Objects WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [Fastly Fanout](https://www.fastly.com/products/real-time), [Soketi](https://docs.soketi.app/), [Centrifugo](https://centrifugal.dev/), and [Gregale Managed realtime](/docs/realtime).

Related: [Supabase Realtime pricing as a chat room grows](/articles/supabase-realtime-pricing-chat-room).
