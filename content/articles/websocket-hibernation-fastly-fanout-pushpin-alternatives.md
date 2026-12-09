**If you want thousands of idle WebSocket or Server-Sent Events (SSE) clients to stay connected at `$0` app compute without buying Pusher or Ably, four architectures solve it: Cloudflare Durable Objects with the WebSocket Hibernation API, Fastly Fanout (managed GRIP), self-hosted Pushpin, and Gregale Managed Realtime.** Each terminates client sockets outside your compute process and only invokes your code when a message or connection event needs application logic.

_Gregale publishes this page. Every platform limit and billing metric below names its vendor and comes from that vendor's documentation, checked on December 9, 2026._

## How connection-offload platforms compare

| Architecture                                     | Where sockets terminate                              | App compute while clients are idle                                                                        | Protocols offloaded                                                        | Heartbeat / keep-alive handling                            | Where it fits best                                                                             |
| ------------------------------------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Cloudflare Durable Objects (Hibernation API)** | Edge Durable Object (evicted from memory while idle) | `$0` duration while hibernating (`setWebSocketAutoResponse` for pings); `$0` egress for outgoing messages | WebSockets (Hibernation handles WebSocket servers; SSE does not hibernate) | Automatic ping/pong response configured once on the object | Apps already running on Cloudflare Workers seeking minimal marginal socket cost                |
| **Fastly Fanout + Compute**                      | Fastly global edge POPs via GRIP handoff             | `$0` origin compute; billed per connection-minute, message, and bandwidth plus Fastly Compute             | WebSockets, SSE, HTTP long-polling                                         | Managed at edge POPs                                       | Globally distributed CDN fan-out in front of any HTTP origin                                   |
| **Pushpin (self-hosted GRIP)**                   | Your own Pushpin reverse-proxy cluster               | Origin can scale down, but Pushpin itself runs 24/7 on your VMs/containers                                | WebSockets, SSE, HTTP streaming                                            | Handled by Pushpin via GRIP `Grip-Keep-Alive`              | Teams wanting open-source, cloud-agnostic GRIP routing they operate themselves                 |
| **AWS API Gateway WebSocket APIs**               | AWS API Gateway edge                                 | `$0` Lambda compute when idle; `$0.25`/million connection-minutes + `$1.00`/million messages              | WebSockets (2h max lifetime, 10m idle timeout)                             | App/client must reconnect <= 2h and send heartbeats <= 10m | Serverless AWS workloads triggering Lambda per `$connect` / `$default` / message               |
| **Gregale Managed Realtime** (Beta)              | Gregale edge gateway                                 | `$0` app compute (microVM parks after idle timeout); delivered messages count toward monthly egress       | WebSockets and HTTPS SSE (`1 MiB` max message)                             | Handled at Gregale edge while app stays parked             | Existing HTTP backends in any language wanting zero separate realtime vendor or Worker rewrite |

## Why container autosleep fails on open sockets

Standard container PaaS hosts (Fly.io autostop, Google Cloud Run, Railway Serverless, Render Free, or Gregale with `gregale app <slug> --websocket-enabled`) keep your container active—and billed—while any TCP/WebSocket or SSE stream remains open inside your process. Even when a client sends zero application messages, browser `EventSource` reconnects or WebSocket ping/pong frames prevent idle timers from triggering.

Offloading moves the socket state out of your app container:

1. **Client handshakes** terminate at an edge proxy or gateway (`wss://<your-app-host>/__gregale/realtime/<endpoint-id>` on Gregale, or Fastly/API Gateway/Durable Objects).
2. **Protocol heartbeats** are answered at the edge without waking your app.
3. **Client events** trigger stateless HTTP `POST` callbacks (Gregale `/realtime/connect`, `/realtime/message`, `/realtime/disconnect`, Pushpin/Fanout GRIP requests, or API Gateway Lambda invocations), allowing the compute instance to pause or park right after responding.
4. **Backend broadcasts** execute as short outbound HTTP publishes (`gregale realtime publish` or REST API / SDK), then let the microVM return to zero compute.

## Gregale Managed Realtime setup and limits

Create a managed endpoint with OIDC JWT verification (RS256/384/512 or ES256/384/512 against your JWKS endpoint) or `static_bearer`, keeping your callback secret on stdin:

```bash
printf '%s\n' "$CALLBACK_TOKEN" | gregale realtime create my-app \
  --callback-url https://my-app.example.com \
  --callback-auth-token-stdin \
  --auth-mode oidc_jwt \
  --auth-issuer https://id.example.com \
  --auth-jwks-url https://id.example.com/.well-known/jwks.json \
  --auth-audience realtime \
  --auth-algorithm RS256 \
  --allowed-origin https://my-app.example.com
```

Manage live connections and broadcast channels without holding sockets in application memory:

```bash
gregale realtime connections my-app EP_ID --principal user-123
gregale realtime subscribe my-app EP_ID CONNECTION_ID orders
gregale realtime publish my-app EP_ID orders --data '{"id":42}'
gregale realtime send my-app EP_ID CONNECTION_ID --data 'hi'
```

| Gregale Plan |    Price | Realtime availability | Endpoints per app / account | Concurrent connections per account |
| ------------ | -------: | --------------------- | --------------------------: | ---------------------------------: |
| **Free**     |  `$0`/mo | Not available         |                           — |                                  — |
| **Hobby**    | `$10`/mo | Beta included         |                  `2` / `10` |                              `200` |
| **Pro**      | `$30`/mo | Beta included         |                 `10` / `50` |                            `1,000` |
| **Scale**    | `$99`/mo | Beta included         |                `25` / `250` |                            `5,000` |

There is no separate per-connection or channel surcharge on Gregale; delivered messages count toward your app's monthly egress allowance. Single realtime nodes cap at `512` concurrent connections per client IP, and original-protocol clients allow `20` frames/sec (`40` burst) up to `1 MiB` per message.

## Limits

- **Beta and Preview boundaries on Gregale:** Original-protocol WebSocket and SSE offload, callbacks, live `publish`/`send`, and fair-use limits are in **Beta** on Hobby (`$10`/mo) and above (`0` on Free). Resumable v2 cursors (`gregale.realtime.v2`), 24-hour retained history (`1,024` messages/channel), presence, subscription tickets, declarative `realtime:` blocks in `gregale.yaml`, and JWT-evaluated `channel_rules` (avoiding `/realtime/authorize-channel` wakeups every 30 seconds on busy channels) are in **Preview**, enabled per account.
- **When Durable Objects or Fastly Fanout win:** If your app already lives inside Cloudflare Workers and only needs WebSockets (not SSE hibernation), Durable Objects WebSocket Hibernation is cheaper per socket at tens of thousands of connections. If you need multi-region global edge POP termination in front of a multi-cloud origin, Fastly Fanout or self-hosted Pushpin fits better (Gregale runs in a single region, Beauharnois, Canada).
- **High-frequency streams:** Workloads streaming constant frame-per-second state with no idle gaps do not save compute from edge callbacks; use `gregale app <slug> --websocket-enabled` (or an always-on instance) instead.

See [Managed realtime](/docs/realtime), [How scaling to zero works](/docs/scale-to-zero), and [Where to host a WebSocket server in 2026](/articles/websockets-scale-to-zero-platforms-compared).

## Sources

Gregale specifications come from [Managed realtime](/docs/realtime) and [Gregale plans](/pricing). External platform documentation checked on December 9, 2026: [Cloudflare Durable Objects WebSocket Hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [Fastly Fanout](https://www.fastly.com/products/real-time), [Pushpin / GRIP](https://pushpin.org/), and [AWS API Gateway WebSocket APIs](https://docs.aws.amazon.com/apigateway/latest/developerguides/apigateway-websocket-api.html).
