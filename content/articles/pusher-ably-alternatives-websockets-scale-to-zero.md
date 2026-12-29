**Pick Pusher Channels if you want simple pub/sub that a team learns in an afternoon and you
can live with a lost message. Pick Ably if messages must arrive in order and survive a
dropped connection, or if you need an uptime SLA. Pusher charges for connections and
messages: $49 a month for 500 connections. Ably charges for people: from $29 a month
for 1,000 monthly users. If both cost too much for sockets that are mostly quiet, Laravel
Reverb, Centrifugo, Supabase Realtime, Cloudflare Durable Objects and Gregale work in
other ways.**

| What you need                                           | Start with                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Live notifications or a dashboard, quickly              | Pusher Channels                                                                            |
| Chat, bids or anything where a missing message is a bug | Ably                                                                                       |
| Many registered users, few online at once               | Pusher Channels: it counts connections, not users                                          |
| Few users who send a lot                                | Ably: messages aren't billed within fair use                                               |
| The Pusher client you have, on your own server          | [Soketi](#soketi-and-laravel-reverb), or Laravel Reverb for a Laravel app                  |
| Your own server with history and presence               | [Centrifugo](#centrifugo)                                                                  |
| Updates that come from Postgres rows                    | [Supabase Realtime](#supabase-realtime)                                                    |
| Tens of thousands of quiet sockets                      | [Cloudflare Durable Objects](#cloudflare-durable-objects)                                  |
| Sockets that stay open while the backend sleeps         | Any hosted service here; [Gregale](#gregale-managed-realtime) includes it with the backend |

_Gregale publishes this page. Prices and limits come from each vendor's own pages, checked
on December 25, 2026. We didn't load-test Pusher or Ably._

## Pusher vs Ably

|                        | Pusher Channels                                              | Ably                                                                    |
| ---------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| You pay for            | Connections at the same time, and messages a day             | Monthly active users                                                    |
| Free                   | 100 connections, 200,000 messages a day                      | 500 monthly users, 500 connections, 6 million messages a month          |
| First paid plan        | Startup $49: 500 connections, 1 million messages a day       | Pro $29 billed yearly or $35 monthly: 1,000 monthly users               |
| Over the limit         | New connections or messages are refused until you upgrade    | $0.05 for each extra user on paid plans, with no cut-off                |
| Delivery               | Best effort: its docs give no guarantee of delivery or order | Ordered per publisher; missed messages are sent again after a reconnect |
| After a dropped socket | You fetch what was missed from your own API                  | Up to 2 minutes are recovered by themselves, longer from history        |
| History                | The last event of a cache channel, for up to 30 minutes      | 24 hours on Free, 7 days on paid plans, up to a year as an option       |
| Largest message        | 10 kB                                                        | 64 KiB on Free, 256 KiB on Pro                                          |
| Presence               | Presence channels                                            | On any channel                                                          |
| Regions                | One cluster for each app, chosen from 9                      | Spread over 12 regions by default                                       |
| SLA                    | Only for some enterprise customers                           | 99.999% with a rebate on Business, from $349 a month                    |
| Compliance             | Ask sales                                                    | SOC 2 report and HIPAA agreement on Business                            |

### Is Ably better than Pusher?

For reliability, yes. Pusher's own docs say that messages can be lost or arrive out of
order, and its advice is to send a sequence number and ask your server for the gaps. Ably
does that work for you: a client that loses its connection for less than two minutes gets
what it missed.

Pusher is still a good choice when the event only says "something changed, reload it". Then a
lost message costs one stale screen, and the simpler API and flat plans win. Two Pusher
rules surprise people: a publish to 50 subscribers counts as 51 messages, and clients can only send
to each other on private and presence channels.

### What Pusher and Ably cost for the same app

| Your app                             | Pusher Channels                 | Ably Pro, billed yearly |
| ------------------------------------ | ------------------------------- | ----------------------- |
| 500 monthly users, 80 online at once | Free                            | Free                    |
| 1,000 monthly users, 300 online      | $49, Startup                    | $29                     |
| 10,000 monthly users, 1,000 online   | $99, Pro with 2,000 connections | $249                    |
| 25,000 monthly users, 2,500 online   | $299, Business with 5,000       | $599                    |
| 50,000 monthly users, 5,000 online   | $299 at the limit, or $499      | $1,149                  |

Pusher costs less as soon as you have many users who are rarely online together. Ably costs
less for a small group that is online all day and talks a lot. Check Pusher's daily messages
too: 1 million a day is about 9,900 posts in rooms of 100 people.

## Pusher and Ably alternatives at a glance

| Service                        | Entry price                                                    | What grows the bill                                   | Missed messages               | You run a server          |
| ------------------------------ | -------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------- | ------------------------- |
| **Soketi**                     | Free software                                                  | Your server                                           | Lost, as with Pusher          | Yes, all month            |
| **Laravel Reverb**             | Free software                                                  | Your server                                           | Lost                          | Yes, all month            |
| **Centrifugo**                 | Free software, with a paid PRO version                         | Your server                                           | Recovered from history        | Yes, all month            |
| **Supabase Realtime**          | On Supabase Pro: 500 peak connections, 5 million messages      | $10 per 1,000 connections, $2.50 per million messages | Read them from the table      | No                        |
| **Cloudflare Durable Objects** | Workers Free: 100,000 requests a day                           | Requests and active time, not sleeping sockets        | You write that part           | No, but you write the hub |
| **AWS API Gateway WebSockets** | 1 million messages and 750,000 connection minutes free, 1 year | Messages and connection minutes                       | You write that part           | No                        |
| **Gregale managed realtime**   | Gregale Hobby, $10 a month with 200 connections                | Traffic past the plan's allowance                     | Preview, released per account | No                        |

## The alternatives

### Soketi and Laravel Reverb

Both speak Pusher's protocol, so `pusher-js` and most Pusher server libraries keep working
and you only change the host:

```js
import Pusher from 'pusher-js';

const client = new Pusher('app-key', {
  wsHost: 'ws.example.com',
  wsPort: 443,
  wssPort: 443,
  forceTLS: true,
  enabledTransports: ['ws', 'wss'],
  cluster: 'mt1', // required by the library, ignored by your server
});
```

Reverb is made by the Laravel team and is the default choice for a Laravel app. Soketi fits
any language, but its last release, 1.6.1, is from March 2024. Reverb and Centrifugo are
still updated.

- **Better than Pusher or Ably when:** a flat server price beats a price per connection.
- **Watch out for:** the server runs all month, and scaling past one needs Redis.

### Centrifugo

An open-source realtime server in Go, with channels, presence, and history that clients can
recover from after a disconnect. Your backend publishes over HTTP or gRPC.

- **Better than Pusher or Ably when:** you want recovery like Ably's on your own servers.
- **Watch out for:** its protocol and client libraries are its own, so both ends change.

### Supabase Realtime

Sends changes in your Postgres tables, broadcast messages and presence to browsers. Pro
includes 500 connections at peak and 5 million messages.
[Supabase Realtime pricing for a chat room](/articles/supabase-realtime-pricing-chat-room)
shows how fast fan-out uses them.

- **Better than Pusher or Ably when:** your data is in Supabase already.
- **Watch out for:** a message to 100 people counts for each of them.

### Cloudflare Durable Objects

Each room is one object that holds its sockets. With hibernation, a quiet object leaves
memory while its sockets stay open, and Cloudflare charges no duration for that time.

- **Better than Pusher or Ably when:** you have very many connections that say little, and
  you like writing the server part.
- **Watch out for:** you build rooms, history and reconnects yourself. Hibernation covers
  WebSockets, not server-sent events.

[WebSocket and SSE offload compared](/articles/websockets-scale-to-zero-platforms-compared#services-that-hold-the-sockets-for-you)
covers Fastly Fanout and Pushpin, which keep connections in front of a normal backend.

### Gregale managed realtime

If your backend runs on Gregale, Gregale can hold the WebSocket or SSE connections while the
app itself is parked. Clients connect to `wss://<app-host>/__gregale/realtime/<id>`. A
client message calls a route in your app, and your app publishes to a channel with one
request. You pay for the app only while it runs, with no price per connection or message.

- **Plans:** none on Free. Hobby at $10 a month has 200 connections, Pro at $30 has
  1,000, and Scale at $99 has 5,000. Hobby allows 2 endpoints for each app.
- **Beta:** connections, callbacks, publish and direct send.
- **Preview, released per account:** history, resuming after a disconnect and presence.
  Until then, treat a message as you would on Pusher: fetch what was missed.
- **Better than Pusher or Ably when:** connections are long, messages are rare, and you want
  one bill for the backend and its sockets.
- **Watch out for:** one region, near Montreal, and no mobile SDKs. For chat as the main
  product, or users on every continent, use Ably.

## Which one for chat?

Ably or Pusher only move the messages. You still build storage, read receipts, moderation
and push notifications. Store each message in your database first, then publish it. Then a
lost event is only a delay, because the client loads the rest from your API when it
reconnects. With that in place, Pusher, Reverb or Gregale is enough for support chat. For
group chat across regions, ordering is worth Ably's price.

## Do you need WebSockets at all?

If data only goes from server to browser, server-sent events are simpler: plain HTTP, and the
browser reconnects by itself. If a delay of 10 seconds is fine, polling is simpler again.
One request every 10 seconds from 100 open tabs is 10 requests a second, which most small
APIs handle.

## How to switch from Pusher to Ably, or away from both

1. **List the channels** and note which ones really need order or history.
2. **Put your publish calls behind one function,** so only one file knows the vendor.
3. **Try the short way first.** Soketi and Reverb accept Pusher clients, and Ably has a
   Pusher adapter, so a test may be a change of host and key.
4. **Publish to both for a week** and connect 5% of clients to the new one.
5. **Pull a network cable.** Send 20 messages while a client is offline, reconnect, and count
   what arrives. That test tells you more than any table here.

## Sources

Checked on December 25, 2026:
[Pusher Channels pricing](https://pusher.com/channels/pricing),
[Pusher on delivery](https://bird.com/docs/pusher/connecting/i-m-having-problems-with-the-reliability-of-my-clients-connections-to-pusher-what-can-i-do),
[Ably pricing](https://ably.com/pricing),
[Ably connection recovery](https://ably.com/docs/connect/states),
[Ably message ordering](https://ably.com/docs/platform/architecture/message-ordering),
[Soketi](https://docs.soketi.app/),
[Laravel Reverb](https://laravel.com/docs/reverb),
[Centrifugo](https://centrifugal.dev/),
[Supabase Realtime pricing](https://supabase.com/docs/guides/realtime/pricing),
[Cloudflare Durable Objects WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/),
[Amazon API Gateway pricing](https://aws.amazon.com/api-gateway/pricing/),
[Gregale managed realtime](/docs/realtime).
