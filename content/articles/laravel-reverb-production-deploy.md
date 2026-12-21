**In production, Laravel Reverb is three processes: the web app, a queue
worker that sends the broadcasts, and the long-running `reverb:start`
server behind a public WebSocket endpoint. Every restart of Reverb drops
all connections, and Reverb keeps no history, so events sent while clients
reconnect reach nobody. Have clients reload state when they reconnect. Past
about 1,000 connections, install `ext-uv`: without it, our Reverb exited at
1,100 connections with exit code 0 and no log line.**

```bash
php artisan install:broadcasting --reverb    # sets BROADCAST_CONNECTION=reverb
php artisan reverb:start --host=0.0.0.0 --port=8080   # WebSocket server
php artisan queue:work --sleep=1 --tries=3            # sends ShouldBroadcast events
```

```js
// client: refetch what you missed after every reconnect
pusher.connection.bind('connected', () => loadOrdersSince(lastSeenId));
```

## What we saw

Laravel 13.48.0 with Reverb 1.15.0 on PHP 8.6.0 (no `ext-uv`, `ext-ev` or
`ext-event`), the database queue on SQLite, and pusher-js 8.6.0 clients in
Node, on 20 December 2026. An `OrderShipped` event implemented
`ShouldBroadcast` on a public `orders` channel.

| Test                                            | Result                                                         |
| ----------------------------------------------- | -------------------------------------------------------------- |
| 5 queued broadcasts, 2 subscribers              | 10/10 delivered; dispatch to client p50 564 ms, max 958 ms     |
| 10 broadcasts with `ShouldBroadcastNow`         | 20/20 delivered; p50 2.6 ms, max 41 ms                         |
| `reverb:restart` during 30 events, 500 ms apart | Clients offline ~15 s; 4 jobs failed; 16 events reached nobody |
| Memory, idle and with 1,000 subscribers         | 40 MB with none, 60 MB with 1,000 (about 20 KB each)           |
| 1,100 subscribers                               | Reverb exited, exit code 0, no log line (twice)                |

Queued broadcasts were slow because `queue:work --sleep=1` waits a second
when the queue is empty; the worker itself spent 9 ms per broadcast.

The restart test went like this. `reverb:restart` printed "Broadcasting
Reverb restart signal." and the old server stopped within 2 s. With no
process manager, we started it again 2 s later. pusher-js went from
`connected` to `connecting` at once, to `unavailable` 10 s later, and back
to `connected` about 15 s after the drop, although the server had been back
for 13 s. Meanwhile:

- 4 broadcast jobs failed while the server was down, with
  `BroadcastException: Pusher error: cURL error 7: Failed to connect to
localhost:8090`, and went to `failed_jobs`;
- the next 16 events were broadcast after Reverb was back but before the
  clients reconnected, so nobody received them.

Only the 10 events from before the restart were delivered.

At 1,100 connections Reverb died silently. With `--debug` it printed "PHP
Fatal error: Allowed memory size of 134217728 bytes exhausted". The Laravel
docs explain the limit: the default event loop uses `stream_select`, which
is "typically limited to 1,024 open files", and Reverb switches to `ext-uv`
when it is installed.

## Why Reverb loses events

### 1. Reverb is a relay, not a store

Reverb forwards a message to whoever is connected at that moment. Any
client that is reconnecting misses it, and nothing replays it. Treat
broadcasts as hints: on `connected`, fetch the current state over HTTP.

### 2. Queued broadcasts fail while Reverb is down

A `ShouldBroadcast` event is a queued job that calls Reverb's HTTP API.
When Reverb is unreachable the job fails like any other, after its tries.
Retry them with `queue:retry` once Reverb is back, or give the jobs enough
tries and backoff to outlast a restart.

### 3. Process limits end the server

The open-file limit and PHP's `memory_limit` both cap connections. Install
`ext-uv` with PECL, raise `ulimit -n`, and set `memory_limit` for the
Reverb process. Then [load-test it](/articles/websocket-load-test-k6) at the
connection count you expect.

## Settings that decide the outcome

Checked 20 December 2026, against the [Laravel Reverb
docs](https://laravel.com/docs/13.x/reverb) and the Reverb 1.15.0 config
file:

| Setting                  | Default         | What it does                                    |
| ------------------------ | --------------- | ----------------------------------------------- |
| `ping_interval`          | 60 s            | Server pings a quiet connection after this long |
| `activity_timeout`       | 30 s            | Clients ping after this long without a message  |
| `max_message_size`       | 10,000 B        | Largest client message                          |
| `max_connections`        | unset           | Per-app connection cap                          |
| `REVERB_SCALING_ENABLED` | false           | Shares messages between servers through Redis   |
| Event loop               | `stream_select` | Switches to `ext-uv` when installed             |

## On Gregale

Run Reverb as its own app with a public port and turn on WebSocket
upgrades for it with `gregale app <name> --websocket-enabled`. An open
WebSocket counts as an in-flight request, so that app stays running, and
billed, while any client is connected. The edge closes a WebSocket that
carries no frames for about 100 seconds, so keep `ping_interval` and
`activity_timeout` at 60 seconds or less. A connection that carries
traffic stays open for up to 24 hours.

Run `queue:work` as a background worker (a Compose service without
`ports:`), since queue workers in the web app stop while it is parked. Each
deploy of the Reverb app restarts it, which drops every connection as
`reverb:restart` does, so the reconnect-and-reload pattern above is
required. Gregale's own [managed realtime](/docs/realtime), in beta on
paid plans, holds connections while your app is parked, but it has its
own client protocol, so code written for Echo and pusher-js changes.

Related: [hosting a Laravel app with a queue worker](/articles/host-laravel-app-queue-worker-database),
[Pusher and Ably alternatives](/articles/pusher-ably-alternatives-websockets-scale-to-zero),
[WebSockets and SSE with scale to zero](/articles/websockets-sse-scale-to-zero)
and [why a WebSocket connection fails](/articles/websocket-connection-failed).

Sources: the Laravel Reverb and [broadcasting](https://laravel.com/docs/13.x/broadcasting)
docs, checked 20 December 2026. Results reproduced locally with Laravel
13.48.0, Reverb 1.15.0, PHP 8.6.0 and pusher-js 8.6.0.
