## Results

Keeping hundreds of mostly quiet WebSocket or `EventSource` Server-Sent Events (SSE) clients connected splits into two completely different cost curves: **edge socket offload** (where an edge proxy holds TCP/TLS sockets and answers heartbeats while your backend pauses or parks) versus **direct container hosting** (where an open socket prevents scale-to-zero timers from ever firing and keeps CPU/RAM billing running for all 720 hours of a 30-day month).

In our **30-day published-pricing model** checked on **December 9, 2026**, **Cloudflare Durable Objects (WebSocket Hibernation API)** is the lowest-cost edge architecture for quiet WebSockets at both small and multi-thousand scale (**$0.00/month** inside Workers Free for `1` quiet socket; **$5.00/month** on Workers Paid at `180` and `2,000` quiet sockets thanks to free auto-response pings and 20:1 incoming message billing). However, Durable Objects Hibernation covers WebSockets only—it does not hibernate SSE—and **AWS API Gateway WebSocket APIs** (**$0.02**, **$2.73**, and **$30.84** gateway-only across those three scenarios) require `<=10`-minute client heartbeats, `2`-hour reconnects, separate Lambda compute, and do not hold `EventSource` SSE streams.

**Gregale Managed Realtime** (in **Beta** on Hobby **$10.00/month**, Pro **$30.00/month**, and Scale **$99.00/month**; unavailable on Free) holds both WebSockets and SSE at the edge with `$0` idle app compute and no per-connection fee. While Gregale costs more standalone than Durable Objects on `1` (`$10.00` vs `$0.00`) or `2,000` WebSockets (`$99.00` vs `$5.00`), it bundles your HTTP backend (`512 MB`–`2 GB`, `200`–`3,000` GB-RAM-h, and `100`–`2,000` GiB egress) and supports idle **SSE** offload (`$30.00/month` up to `1,000` WS/SSE connections) where Durable Objects Hibernation, AWS API Gateway, and Pusher Channels do not.

| Scenario (30-day / 720h month)                      | Gregale Realtime | Cloudflare DO (Hibernation) | AWS API Gateway WS\* | Ably (MAU)\* | Pusher Channels\* | Fly.io (`24/7`) | Railway (`24/7`) | Cloud Run (`instance`) |
| --------------------------------------------------- | ---------------: | --------------------------: | -------------------: | -----------: | ----------------: | --------------: | ---------------: | ---------------------: |
| 1 quiet WebSocket (`0` app msg/day)                 |           $10.00 |                   **$0.00** |              $0.02\* |  **$0.00\*** |       **$0.00\*** |           $2.19 |            $5.00 |                 $44.03 |
| 180 quiet WebSockets (`1` msg/client/day)           |           $10.00 |                       $5.00 |              $2.73\* |  **$0.00\*** |          $49.00\* |           $3.69 |            $6.00 |                 $44.03 |
| 2,000 quiet WebSockets (`10` msg/client/day)        |           $99.00 |                   **$5.00** |             $30.84\* |     $85.00\* |          $99.00\* |           $7.38 |           $12.00 |                 $93.28 |
| 500 quiet browser SSE clients (`1` push/client/day) |           $30.00 |                 — (WS only) |          — (WS only) |  **$0.00\*** |      — (Channels) |           $3.69 |            $6.00 |                 $44.03 |

_\*AWS API Gateway WS, Ably, and Pusher figures cover the standalone socket gateway / pub/sub service only; you still host and pay separately for your backend application, API routes, or Lambda state store. Gregale, Cloudflare Durable Objects, Fly.io, Railway, and Cloud Run figures include the application runtime tier listed in `vendors.json`._

## Scenario-by-scenario breakdown

- **1 quiet WebSocket all month (`720h`, heartbeat pings only):** **Cloudflare DO ($0.00)**, **Ably Free ($0.00)**, and **Pusher Sandbox ($0.00)** win on price, with **AWS API Gateway ($0.02)** close behind (modeling 6 keepalive pings/hour for the 10-minute idle limit). **Fly.io ($2.19)** keeps one `256 MB` Machine awake all month. **Gregale ($10.00)** is overkill for a single hobby socket because Managed Realtime is unavailable on Gregale Free.
- **180 quiet WebSockets (`5,400` app messages/month):** Exceeds Pusher's `100`-connection Sandbox, pushing Pusher to Startup (**$49.00** pub/sub only). **Ably Free ($0.00)** covers up to `500` MAUs and `500` concurrent connections (`$29–$35`/month on Pro if you need paid SLAs). **AWS API Gateway ($2.73** gateway-only), **Fly.io ($3.69** single `512 MB` Machine), **Cloudflare DO Workers Paid ($5.00)**, and **Railway ($6.00)** undercut **Gregale Hobby ($10.00)** on pure standalone fee, though Gregale Hobby bundles `200` GB-RAM-h (`1.33` GB-RAM-h used for callbacks), `100` GiB egress, and `5` scale-to-zero apps (`180` fits inside Hobby's `200`-connection limit). **Cloud Run ($44.03)** bills continuous instance time (`1 vCPU / 0.5 GiB` after the `240,000` vCPU-s and `450,000` GiB-s free tier) while still disconnecting clients every `60` minutes.
- **2,000 quiet WebSockets (`600,000` app messages/month):** **Cloudflare DO ($5.00)** dominates pure WebSocket economics (`32,000` billed DO requests after the 20:1 incoming message ratio, well under the `1,000,000` included requests on Workers Paid). Self-managed containers on **Fly.io ($7.38** for two `512 MB` Machines) and **Railway ($12.00)** stay low if you operate multi-node WebSocket state yourself. **Cloud Run ($93.28)** requires two instances due to its `1,000` connections-per-container limit, while **Gregale Scale ($99.00**, up to `5,000` connections) ties **Pusher Pro ($99.00**, `2,000`-connection cap) and slightly exceeds **Ably Pro ($85.00** monthly / `$79.00` annual for `2,000` MAUs, pub/sub only).
- **500 quiet browser `EventSource` SSE clients (`15,000` pushes/month):** **Cloudflare Durable Objects Hibernation**, **AWS API Gateway WebSocket APIs**, and **Pusher Channels** cannot offload standard long-lived browser `EventSource` SSE streams (`—`). **Ably Free ($0.00** pub/sub only up to `500` MAU/conns), **Fly.io ($3.69** always-on `512 MB` Machine), and **Railway ($6.00** always-on `512 MB` container) cost less than **Gregale Pro ($30.00**, up to `1,000` WS/SSE connections with backend compute paused), while **Gregale Pro** undercuts **Cloud Run ($44.03)** without Cloud Run's `60`-minute forced SSE disconnect.

## Where edge offload saves real engineering and billing

When an HTTP backend already runs on a PaaS and only needs sporadic broadcasts, live notifications, or agent stream updates over long-lived client tabs:

1. **Direct containers (`Fly.io`, `Railway`, `Cloud Run`) never scale to zero with open sockets.** One open idle socket keeps the instance billed `720h`/month. At multi-instance scale (`>1,000` connections), you also have to deploy and pay for Redis Pub/Sub (or NATS) to route events between instances.
2. **Gregale Managed Realtime keeps the app ordinary HTTP (`POST` callbacks).** Idle connections and edge heartbeats run in Gregale's gateway while your backend stays parked (`$0` app compute). You keep standard stateless deploys and canary rollouts in Node, Python, or Go without rewriting the app into Durable Objects isolates. See [Managed realtime](/docs/realtime) and [Hold WebSocket and SSE connections while your backend scales to zero](/articles/websockets-sse-scale-to-zero).

## Data and reproduction

Download the [complete reproduction kit](/research/websocket-sse-idle-cost-matrix-2026-12-09/reproduction.tar.gz) and run this command in the extracted directory. It uses Python 3.11 or later and the standard library only.

```sh
python3 analyze.py --verify
```

- [Vendor pricing and protocol inputs (JSON)](/research/websocket-sse-idle-cost-matrix-2026-12-09/vendors.json)
- [WebSocket and SSE scenarios (JSON)](/research/websocket-sse-idle-cost-matrix-2026-12-09/scenarios.json)
- [Calculated monthly cost summary (JSON)](/research/websocket-sse-idle-cost-matrix-2026-12-09/summary.json)
- [Deterministic Python model](/research/websocket-sse-idle-cost-matrix-2026-12-09/analyze.py)
- [Kit instructions (Markdown)](/research/websocket-sse-idle-cost-matrix-2026-12-09/README.md)

## Limits

This is a **published-pricing and protocol-capability model** checked on December 9, 2026 over a uniform `30`-day (`720h` / `43,200`-minute) month, not live multi-vendor invoices. It isolates idle socket-holding economics (light `0`–`10` app messages/client/day); continuous high-frequency streams (games, audio signaling, sub-second telemetry) saturate edge callback hops and belong on always-on sockets (`gregale app <slug> --websocket-enabled`, Fly.io, or Workers). **Gregale Managed Realtime** has three explicit caveats: it is unavailable on **Free**, core endpoints/callbacks/live publish are **Beta** while resumable v2 cursors, 24h retained history, presence, and `channel_rules` are **per-account Preview**, and Gregale runs in a single region (Beauharnois, Canada), so workloads needing multi-region edge POP termination should pick Cloudflare Durable Objects, Ably, or Fastly Fanout.

## Sources

- [Gregale Managed realtime](/docs/realtime), [Plans and pricing](/docs/plans), and [Where to host a WebSocket server in 2026](/articles/websockets-scale-to-zero-platforms-compared)
- [Cloudflare Durable Objects WebSocket best practices](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) and [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [AWS API Gateway pricing](https://aws.amazon.com/api-gateway/pricing/) and [API Gateway WebSocket quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-execution-service-websocket-limits-table.html)
- [Ably pricing](https://ably.com/pricing)
- [Pusher Channels pricing](https://pusher.com/channels/pricing/)
- [Fly.io resource pricing](https://fly.io/docs/about/pricing/) and [Fly Proxy autostop](https://fly.io/docs/reference/fly-proxy-autostop-autostart/)
- [Railway plans](https://docs.railway.com/reference/pricing/plans) and [Railway App Sleeping](https://docs.railway.com/reference/app-sleeping)
- [Google Cloud Run pricing](https://cloud.google.com/run/pricing) and [Cloud Run WebSockets](https://cloud.google.com/run/docs/triggering/websockets)
