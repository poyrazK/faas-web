**Most hosts that run containers can run your WebSocket server: Render, Railway,
Fly.io, Google Cloud Run, Heroku and Gregale's paid plans, and since October 2026
Vercel Functions too. So don't choose by "does it support WebSockets", but by two
questions: how long may a connection stay open, and what do you pay while it's
quiet? For an ordinary chat or dashboard server, Render, Railway or Fly.io is
the simple answer. For thousands of quiet connections, use a service that holds
them for you: Cloudflare Durable Objects, Amazon API Gateway or Gregale managed
realtime.**

| If you…                                                     | Pick                                                                          | Why                                                                |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Have a `ws`, Socket.IO or FastAPI server and want it online | Render or Railway                                                             | No time limit on a connection, nothing to configure                |
| Need players or users close to the server                   | Fly.io                                                                        | Several regions, and idle connections stay open                    |
| Have many clients that are mostly quiet                     | Cloudflare Durable Objects                                                    | A sleeping object keeps its sockets and bills no compute time      |
| Are on AWS and like Lambda                                  | Amazon API Gateway                                                            | It holds the socket and runs your code per message                 |
| Want your app to sleep while clients stay connected         | Gregale managed realtime (beta)                                               | The connection lives at the edge; messages arrive as HTTP requests |
| Only stream AI answers for a minute or two                  | Vercel Functions or Cloud Run                                                 | Their time limits are longer than the stream                       |
| Don't want to run a server at all                           | [Pusher or Ably](/articles/pusher-ably-alternatives-websockets-scale-to-zero) | You publish through their API                                      |

The catch on most container hosts is that an open connection counts as use. The app
never sleeps and is billed all month, even when nobody sends anything. To estimate a
bill, [compare idle WebSocket and SSE costs across eight platforms](/research/websocket-sse-idle-cost-matrix-2026-12-09)
for scenarios ranging from one quiet socket to 2,000.

_Gregale publishes this page. Every limit and price names its vendor and comes
from that vendor's own docs or pricing page. The hosting table was checked on
December 24, 2026, the free options on December 4, and the cost comparison on
November 28, 2026._

## Which hosts can run a WebSocket server

| Host                           | Runs a WebSocket server                                                           | How long a connection can stay open                                              | Free option                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Render**                     | Yes, on web services                                                              | No fixed limit; it closes when the instance is replaced, as in a deploy          | Free web services, which spin down after 15 minutes without inbound traffic                       |
| **Railway**                    | Yes, over HTTP/1.1                                                                | No limit, even while idle                                                        | Free plan with $5 of usage a month; services sleep after 5 to 10 minutes without outbound traffic |
| **Fly.io**                     | Yes                                                                               | Until your app or the client closes it, or Fly restarts its proxy                | Free plan: $1 of credit, or $5 of usage a month once you add a card                               |
| **Google Cloud Run**           | Yes                                                                               | The request timeout: 5 minutes by default, up to 60                              | 240,000 vCPU-seconds a month with instance-based billing, about 67 hours of one vCPU              |
| **Heroku**                     | Yes                                                                               | Closed after 55 seconds with no data in either direction                         | None; Eco dynos cost $5 a month and sleep after 30 minutes idle                                   |
| **Northflank**                 | Yes, on HTTP ports                                                                | Not stated                                                                       | Sandbox: 2 services that don't sleep                                                              |
| **Vercel Functions**           | Yes, on all plans                                                                 | The function's maximum duration: 300 seconds on Hobby, 800 on Pro                | Hobby                                                                                             |
| **Netlify**                    | Netlify Functions: no. Netlify Server: yes, in Early Access until January 7, 2027 | Not stated; an open connection keeps the server running                          | Free until January 7 for accounts created before December 16, 2026                                |
| **Cloudflare Durable Objects** | Yes, on Workers; the object hibernates while idle                                 | Not stated; the socket stays open while the object hibernates                    | Workers Free: 100,000 requests and 13,000 GB-s a day, WebSocket messages counted as requests      |
| **Amazon API Gateway**         | Managed WebSocket APIs; Lambda runs once per message                              | 2 hours, and closed after 10 idle minutes                                        | New AWS accounts get up to $200 in Free Tier credits                                              |
| **Gregale**                    | Yes, on Hobby and above; managed realtime can hold the socket                     | 24 hours while it carries traffic; closed after about 100 seconds without frames | None; Free serves no WebSockets, and Hobby is $10 a month                                         |

Render, Railway, Fly.io, Cloud Run, Heroku, Northflank and Gregale run an ordinary
WebSocket server, such as `ws`, Socket.IO or a FastAPI endpoint, inside your
container. Vercel runs it inside a function. Durable Objects and API Gateway
hold the socket for you and run your code when a message arrives.

Some lists say that Railway cuts WebSockets off after 15 minutes. Its
[documentation](https://docs.railway.com/networking/public-networking/specs-and-limits)
says the opposite: the 15 minutes are for ordinary HTTP requests, and WebSocket
connections "can stay open indefinitely".

## What your server needs, wherever it runs

Every host closes connections sometimes: at a deploy, a restart or a time limit.
These four things decide whether your users notice.

1. **A heartbeat.** Send a ping every 30 seconds. It keeps proxies from closing a
   quiet connection, and shows you which clients are gone.
2. **A goodbye.** Close the sockets when the host asks the process to stop, so
   clients reconnect at once instead of waiting.
3. **Reconnecting, with growing random waits.** Otherwise all clients come back in the
   same second after a deploy.
4. **A shared channel once you run two copies.** A client on copy A doesn't hear what
   copy B sends. Redis Pub/Sub is the usual fix. Socket.IO also needs
   [sticky sessions](https://socket.io/docs/v4/using-multiple-nodes/) unless you turn
   off its polling mode.

The first two, in Node.js with `ws`:

```js
import { WebSocketServer } from 'ws';

const wss = new WebSocketServer({ port: Number(process.env.PORT ?? 8080) });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => (ws.isAlive = true));
  ws.on('message', (data) => ws.send(`echo: ${data}`));
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate(); // no answer since the last ping: the client is gone
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);

process.on('SIGTERM', () => {
  for (const ws of wss.clients) ws.close(1012, 'restarting');
  wss.close(() => process.exit(0));
});
```

And the third, in the browser:

```js
let tries = 0;

function connect() {
  const ws = new WebSocket('wss://example.com/ws');
  ws.onopen = () => {
    tries = 0;
  };
  ws.onclose = () => {
    const wait = Math.min(30_000, 300 * 2 ** tries++) * (0.5 + Math.random() / 2);
    setTimeout(connect, wait);
  };
}
connect();
```

We ran both on 24 December 2026, with the ping set to 0.7 seconds to save time. After a
restart the client was back on its second try, and a client that never answered was
dropped at the second ping. For testing under load, see
[WebSocket load tests with k6](/articles/websocket-load-test-k6).

## Free WebSocket hosting

Each free option has a catch for a WebSocket server:

- **Render Free** counts WebSocket messages as inbound traffic, so a socket
  that carries a heartbeat keeps the service up, using the workspace's 750
  free instance hours a month. A quiet one spins down after 15 minutes, and
  the next connection waits about a minute while it spins back up.
- **Railway Free** includes $5 of usage a month. A service that keeps sending
  heartbeats never sleeps, so it runs all month on that $5; a small one costs
  about $3.50, worked out below.
- **Cloud Run's** free tier covers about 67 hours of one vCPU a month, and an
  instance holding a socket is billed the whole time it is open.
- **Cloudflare Durable Objects** on Workers Free suit quiet sockets best: an
  object that can hibernate is not billed for duration, and the daily allowance
  resets at 00:00 UTC. Your code has to run on Workers.
- **Gregale Free** serves no WebSockets. Hobby ($10 a month) does, and its
  managed realtime holds the sockets while the app is parked.

## At a glance

| Platform                                     | Where the open connection lives                  | Cost while a client is connected but quiet                                  | Connection limits                                                   |
| -------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **Gregale managed realtime**                 | Gregale's edge; your app is parked               | No app compute; delivered messages count toward the app's egress            | Hobby: 200 concurrent connections per account; messages up to 1 MiB |
| **Cloudflare Durable Objects (Hibernation)** | A Durable Object, evicted from memory while idle | No duration charge while it can hibernate; protocol pings are free          | Hibernation covers WebSocket servers only; timers keep it awake     |
| **Amazon API Gateway WebSocket APIs**        | API Gateway; Lambda runs once per message        | $0.25 per million connection minutes and $1.00 per million messages         | 2 hours per connection, closed after 10 idle minutes                |
| **Google Cloud Run**                         | Your container instance                          | The instance stays active and is billed with instance-based billing         | The request timeout: 5 minutes by default, up to 60                 |
| **Fly.io**                                   | Your Machine                                     | The Machine keeps running, billed by the second                             | Fly Proxy stops the last Machine only when it has no traffic        |
| **Vercel Functions**                         | A function instance                              | Provisioned Memory for the instance's lifetime; Active CPU only on messages | 300 seconds on Hobby; 800 on Pro, or 1,800 in the extended beta     |
| **Railway**                                  | Your service                                     | The service stays awake while it sends traffic, heartbeats included         | Sleeps 5 to 10 minutes after its last outbound traffic (Serverless) |

## Services that hold the sockets for you

If your app may sleep while clients stay connected, something else has to keep the connection open. Five products
do that:

| Product                        | What you pay while clients are quiet                               | What it holds                 | Fits best                                                          |
| ------------------------------ | ------------------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------ |
| **Cloudflare Durable Objects** | No compute time while the object hibernates                        | WebSockets                    | Apps that already run on Workers                                   |
| **Fastly Fanout**              | Connection minutes, messages and traffic, plus Fastly Compute      | WebSockets, SSE, long polling | Users around the world, in front of any HTTP server                |
| **Pushpin**, open source       | Nothing per connection, but the Pushpin server runs all month      | WebSockets, SSE, HTTP streams | Teams who want to run it themselves                                |
| **Amazon API Gateway**         | $0.25 per million connection minutes                               | WebSockets, 2 hours at most   | Apps on AWS with Lambda                                            |
| **Gregale managed realtime**   | No app compute; delivered messages count toward the plan's traffic | WebSockets and SSE            | An HTTP backend in any language that should sleep between messages |

They work in a similar way. The product answers the heartbeats. When a client sends something, it calls your
backend with an ordinary request, and your backend answers and may sleep again. To send to clients, your backend
makes one short HTTP call.

They don't help when data never stops. A game that sends 30 updates a second keeps your code busy either
way, so run a normal WebSocket server for it. For tens of thousands of quiet sockets on Workers, Durable Objects
cost less per connection than Gregale. Checked in each vendor's documentation on December 9, 2026.

## One quiet client, connected all month

What a single client that stays connected for 30 days and sends nothing costs,
not counting a plan's base price:

- **Cloudflare Durable Objects:** with the Hibernation API, close to nothing.
  Connecting is one request, the runtime answers pings without waking the
  object, and an object that can hibernate is not billed for duration.
- **Amazon API Gateway:** 43,200 connection minutes is about a cent. The client
  reconnects at least every 2 hours, and sends a heartbeat at least every 10
  minutes to avoid the idle timeout.
- **Gregale:** no compute. The app stays parked, and the connection uses 1 of
  the 200 that Gregale Hobby ($10 a month for 5 apps) allows per account.
- **Fly.io:** the Machine never stops: $2.19 a month for a 256 MB
  shared-cpu-1x Machine.
- **Railway:** the service never sleeps: about $3.50 a month for one averaging
  256 MB and 0.05 vCPU.
- **Cloud Run:** one instance stays active all month, billed at instance-based
  rates, and the client reconnects at least every 60 minutes.
- **Vercel:** the connection closes at the function's maximum duration, so the
  client reconnects every 5 minutes on Hobby, and the instance's memory is
  billed the whole time.

At one connection, Cloudflare and API Gateway cost the least. The cost of the
other designs grows with the hours connected, not the messages sent.

## What each design asks of your code

- **Cloudflare Durable Objects** run on Workers. Accept the socket with
  `state.acceptWebSocket()` rather than `accept()`, which would bill duration
  for the whole connection. Keep per-connection state with
  `serializeAttachment()`, because in-memory state is reset when the object is
  evicted. Avoid `setTimeout` and `setInterval`, which stop it from
  hibernating. Incoming messages are billed as requests at a 20:1 ratio;
  outgoing messages are free.
- **Amazon API Gateway** turns `$connect`, `$disconnect` and each message into
  an integration call, usually to Lambda. Your backend sends to a client
  through API Gateway's `@connections` API, so it has to keep each client's
  connection ID. Frames are at most 32 KB and messages 128 KB.
- **Gregale managed realtime** keeps your app an ordinary HTTP service: connect,
  message and disconnect arrive as signed `POST` callbacks, and the app
  publishes to channels with the CLI, the API or an SDK, then parks again. It
  is in beta on every paid plan.
- **Cloud Run, Fly.io, Railway and Vercel** run a normal WebSocket server, such
  as `ws` or Socket.IO, inside your instance. Clients need reconnect logic, and
  several instances need a shared channel such as Redis Pub/Sub to reach each
  other's clients. Cloud Run gives best-effort session affinity and up to
  1,000 concurrent connections per container.

## Server-Sent Events

SSE is a long HTTP response, so on Cloud Run, Fly.io, Railway and Vercel it
keeps an instance busy as a WebSocket does, and [Cloud Run's request timeout](/articles/cloud-run-timeout-limit) and
Vercel's maximum duration end it the same way. Browsers reconnect an `EventSource` on their own and send
`Last-Event-ID`, so the reconnects are easier than with WebSockets. Durable
Objects hibernate only as WebSocket servers. Gregale's realtime edge holds
SSE connections the same way as WebSockets, with the app parked.

## Do you need a WebSocket at all?

Only when both sides send often: chat, games, shared editing, live control.

- **The server talks and the browser listens** (notifications, progress, AI answers,
  dashboards): use server-sent events. They're plain HTTP, reconnect by themselves
  and pass more proxies.
- **An update every minute is soon enough:** ask again with a normal request.
- **Sensors and devices on bad networks:** look at MQTT. It has delivery guarantees
  and "last known value" built in, but it needs a broker. Browsers can speak it only
  over a WebSocket, so it doesn't replace one there.

The price of WebSockets is that they hold a place on a server. You handle
reconnects, missed messages, sign-in and load balancing yourself, and ordinary HTTP
caching doesn't apply. [WebSocket, SSE or polling for a
chat](/articles/websocket-vs-sse-vs-polling-chat) goes through one example.

## Gregale managed realtime

[Gregale managed realtime](/features/realtime-scale-to-zero) holds the client's WebSocket or SSE connection
instead of your app. It answers heartbeats while the app is parked, turns each
client frame into a `POST` to your `/realtime/message` callback, and delivers
what your backend publishes. Realtime has no separate charge: delivered
messages count toward the app's monthly egress.

| Plan  | Endpoints per app / account | Concurrent connections per account |
| ----- | --------------------------: | ---------------------------------: |
| Hobby |                      2 / 10 |                                200 |
| Pro   |                     10 / 50 |                              1,000 |
| Scale |                    25 / 250 |                              5,000 |

Managed realtime is not on Gregale Free. An app can also serve WebSockets
itself with `gregale app <slug> --websocket-enabled`, and then it stays running,
and billed, while any connection is open. Gregale's edge closes such a socket
after about 100 seconds without frames, so send a ping at least every 60
seconds, and keeps one that carries traffic open for up to 24 hours. See
[Hold WebSocket and SSE connections while your backend scales to zero](/articles/websockets-sse-scale-to-zero)
for the setup. A runnable chat and notifications example is
[gregale-dev/scale-to-zero-websockets](https://github.com/gregale-dev/scale-to-zero-websockets).

Streamlit apps hold one WebSocket per open browser tab, so the same rules
decide when they can sleep; see
[Where to host a Streamlit app in 2026](/articles/host-streamlit-app-without-sleeping).
For hosted messaging services, see [Pusher & Ably alternatives](/articles/pusher-ably-alternatives-websockets-scale-to-zero).

## Sources

Hosting table, checked on December 24, 2026, and free options, checked on December 4:
[Render WebSockets](https://render.com/docs/websocket),
[Render Free instances](https://render.com/docs/free),
[Railway public networking limits](https://docs.railway.com/networking/public-networking/specs-and-limits),
[Railway Free plan](https://docs.railway.com/pricing/free-plan),
[Fly.io WebSockets](https://fly.io/docs/networking/websockets/),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Cloud Run pricing](https://cloud.google.com/run/pricing),
[Heroku WebSockets](https://devcenter.heroku.com/articles/websockets),
[Heroku HTTP routing](https://devcenter.heroku.com/articles/http-routing),
[Heroku Eco dyno hours](https://devcenter.heroku.com/articles/eco-dyno-hours),
[WebSockets on Vercel Functions](https://vercel.com/docs/functions/websockets) and
[their general availability](https://vercel.com/changelog/websocket-support-is-now-generally-available),
[Northflank ports](https://northflank.com/docs/v1/application/network/configure-ports),
[Netlify Server](https://docs.netlify.com/build/server/),
[Gregale networking](/docs/networking) and
[Gregale plans](/docs/plans).

Cost comparison, checked against each vendor's own pages on November 28, 2026:
[Cloudflare Durable Objects WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/),
[Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/),
[Amazon API Gateway pricing](https://aws.amazon.com/api-gateway/pricing/),
[API Gateway WebSocket quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-execution-service-websocket-limits-table.html),
[Cloud Run WebSockets](https://cloud.google.com/run/docs/triggering/websockets),
[Fly.io autostop and autostart](https://fly.io/docs/launch/autostop-autostart/),
[Fly Proxy autostop](https://fly.io/docs/reference/fly-proxy-autostop-autostart/),
[Fly.io resource pricing](https://fly.io/docs/about/pricing/),
[WebSockets on Vercel Functions](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections),
[Railway Free plan](https://docs.railway.com/pricing/free-plan),
[Railway plans](https://docs.railway.com/pricing/plans),
[Gregale managed realtime](/docs/realtime) and
[Gregale plans](/docs/plans).
