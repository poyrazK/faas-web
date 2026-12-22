**To load-test a WebSocket backend, hold the number of open sockets you
expect at peak, send messages at your real rate, and measure delivery time
from send to receipt, not connect time. In our k6 test the same 2 messages
a second went from a 35 ms p99 at 1,000 sockets to 309 ms at 4,000, and
memory grew by about 14 KB per socket. Those two numbers tell you how many
connections one instance can hold before you buy more.**

```js
// load.js — k6 v1.5.0
import { WebSocket } from 'k6/experimental/websockets';
import { setTimeout } from 'k6/timers';
import { Trend, Counter } from 'k6/metrics';

const delivery = new Trend('delivery_ms', true);
const wsErrors = new Counter('ws_errors');

export const options = {
  scenarios: {
    sockets: {
      executor: 'ramping-vus',
      stages: [
        { duration: '30s', target: 1000 },
        { duration: '60s', target: 1000 },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: { delivery_ms: ['p(95)<250'], ws_errors: ['count<10'] },
};

export default function () {
  const ws = new WebSocket(__ENV.WS_URL); // a URL that skips history replay
  ws.onmessage = (e) => delivery.add(Date.now() - JSON.parse(e.data).sentAt);
  ws.onerror = () => wsErrors.add(1);
  setTimeout(() => ws.close(), 20000 + Math.random() * 10000); // stay 20–30 s
}
```

A second scenario posts the messages at a fixed rate with
`constant-arrival-rate` and `http.post`, stamping each with `sentAt`.

## What we saw

k6 v1.5.0 against a Node 26.5 server using `ws` 8.23.4, both on one machine
over loopback, on 20 December 2026. Each virtual user opened a socket,
stayed 20–30 seconds, closed it and reconnected; 2 messages a second went
to every connected socket. We sampled the server's memory every 5 seconds.

| Peak sockets | Delivery p50 | p95   | p99    | Max    | Errors | Memory per socket | Thresholds |
| ------------ | ------------ | ----- | ------ | ------ | ------ | ----------------- | ---------- |
| 1,000        | 8 ms         | 17 ms | 35 ms  | 94 ms  | 0      | +14.4 KB          | Passed     |
| 4,000        | 24 ms        | 88 ms | 309 ms | 433 ms | 15     | +13.8 KB          | Failed     |

The 4,000-socket run delivered 666,336 messages over 14,718 WebSocket
sessions; connect time stayed low (p95 5 ms) while delivery time grew,
because each message now went to four times as many sockets. The 15
connection errors broke the `count<10` threshold, so k6 exited non-zero,
which is what makes the test usable in CI. Process memory went from 57 MB
to 111 MB and the JavaScript heap by about 8.7 KB per socket.

Three things went wrong before the numbers were right:

| Problem                                    | Symptom                                   | Fix                                    |
| ------------------------------------------ | ----------------------------------------- | -------------------------------------- |
| `k6/websockets` import                     | "unknown dependency : k6/websockets"      | `k6/experimental/websockets` in v1.5.0 |
| A script bug reconnected in a tight loop   | "connect: can't assign requested address" | Fix the loop; watch `TIME_WAIT`        |
| Server replayed history to each new socket | Fake delivery p95 of 1 minute 8 seconds   | Skip replay for test sockets           |

The second problem is the load generator running out of local ports, not
the server failing: 7,447 connections sat in `TIME_WAIT` after the
4,000-socket run alone. Generate large socket counts from more than one
machine or IP address.

## Why WebSocket load tests mislead

### 1. Connect time is the easy part

Opening sockets stayed fast throughout. The cost is fan-out: every
published message is written to every subscribed socket, so delivery time
grows with sockets × message rate.

### 2. Sockets that never close hide leaks

Real clients disconnect and reconnect. Our users stayed 20–30 seconds, so
the run covered 14,718 sessions instead of 4,000, and exercised cleanup.

### 3. Load generator and server on one machine compete

Our numbers include k6's own CPU use on the same machine. Use them to
compare runs, and run the real test from separate hosts.

## Tools compared

Checked 20 December 2026, against the [k6 WebSockets
docs](https://grafana.com/docs/k6/latest/javascript-api/k6-experimental/websockets/),
the [Artillery WebSocket engine
docs](https://www.artillery.io/docs/reference/engines/websocket) and the
[Gatling WebSocket docs](https://docs.gatling.io/reference/script/websocket/):

| Tool      | Scripts in           | Good at                                 |
| --------- | -------------------- | --------------------------------------- |
| k6        | JavaScript           | Thresholds that fail CI, custom metrics |
| Artillery | YAML plus JavaScript | Quick scenarios, Socket.IO engine       |
| Gatling   | Java, Scala, Kotlin  | JVM teams, HTML reports per run         |

## On Gregale

Run k6 against a staging copy of the app, not production. If the app
serves WebSockets itself (`gregale app <name> --websocket-enabled`), each
open socket keeps the instance running, so a test with thousands of
sockets is the same as that many users online: watch memory per instance
against the app's RAM size. Gregale's [scenario load
tests](/docs/scenario-tests-load), in beta on every plan, drive HTTP
journeys, which covers the publish side but not the sockets.

With [managed realtime](/docs/realtime), in beta on paid plans, Gregale
holds the connections and `--max-connections` caps them per endpoint, so
the test measures your publish path and the realtime service rather than
your app's memory.

Related: [k6 vs Locust for HTTP load tests](/articles/k6-vs-locust), [WebSockets and SSE with scale to zero](/articles/websockets-sse-scale-to-zero), [the Socket.IO Redis adapter on multiple nodes](/articles/socket-io-redis-adapter-multiple-nodes), [why a WebSocket connection fails](/articles/websocket-connection-failed), [WebSocket platforms compared](/articles/websockets-scale-to-zero-platforms-compared) and [WebSocket vs SSE vs polling for chat](/articles/websocket-vs-sse-vs-polling-chat).

Sources: the k6, Artillery and Gatling docs linked above, checked 20
December 2026. Results reproduced locally with k6 v1.5.0, Node 26.5 and
`ws` 8.23.4.
