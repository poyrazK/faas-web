**Supabase Realtime bills each chat message once for the sender and once for
every other person who receives it, so cost follows room size, not messages
sent. With 1,000 people online and the same number of messages written, our
model costs $42.50 a month in rooms of 5, $112.50 in rooms of 25 and $382.50
in rooms of 100, Pro plan included. Peak connections add $10 in all three.**

| People per room | Messages written | Messages billed | Message fee | Peak connections | Total with Pro |
| --------------- | ---------------- | --------------- | ----------- | ---------------- | -------------- |
| 5               | 1.44 million     | 7.2 million     | $7.50       | $10              | **$42.50**     |
| 25              | 1.44 million     | 36 million      | $77.50      | $10              | **$112.50**    |
| 100             | 1.44 million     | 144 million     | $347.50     | $10              | **$382.50**    |

## What we modeled

1,000 people are online for four hours a day, 30 days a month, and each
writes 12 messages an hour. Only the room size changes. Pro costs $25 and
includes 5 million messages and 500 peak connections; after that it's $2.50
per million messages and $10 per 1,000 connections. Both are sold in whole
packages. Prices were read on 22 December 2026, and nothing was run on a live
project.

## Why the bill multiplies

### One message, many deliveries

A broadcast to a room counts as one message sent plus one for each subscribed
client that receives it. The sender isn't counted again unless you turn on
self-send. In a room of five that is 1 + 4 = 5. In a room of 100 it is 100.

```text
billed messages = messages written × people in the room
```

Loading chat through database changes doesn't avoid this. A change counts
once per client listening to it, and the sender usually listens too.

### Peak connections are counted once a month

The figure is the highest number of clients connected at the same time in the
billing cycle, added up over your projects. A person in five channels on one
socket is one connection. A person with three browser tabs is usually three.
One busy evening sets the month.

### Servers can be billed as listeners

A backend that subscribes to a channel just to send into it receives, and
pays for, everything said there. Send from the server through the Broadcast
REST API.

## What presence adds

Presence messages count toward the same total. If each person's status
changes twice an hour and everyone in the room hears it:

| People per room | Added messages | Total with Pro |
| --------------- | -------------- | -------------- |
| 5               | 1.2 million    | $45.00         |
| 25              | 6 million      | $127.50        |
| 100             | 24 million     | $442.50        |

Two changes an hour is modest. Presence isn't meant for typing indicators:
Supabase limits each client to 5 presence calls in 30 seconds and advises
against frequent updates. Send "typing" as a broadcast, at most once every
few seconds, and only in small rooms.

## Limits before the price

One room of all 1,000 people would bill 1.44 billion messages, $3,622.50. It
wouldn't get that far: 12,000 messages an hour to 1,000 people is 3,333
deliveries a second, and Pro's default limit is 2,500. Clients are then
disconnected until traffic drops. On paid plans support can raise the limit.

The Free plan allows 200 connections, 100 messages a second and 2 million
messages a month, enough to build with.

## How to lower the bill

1. **Subscribe to what is on screen.** Someone in 20 rooms needs live
   messages for the open one. For the others, send a small "new message" note
   to a personal channel, at most every few seconds.
2. **Batch busy rooms.** Collect 500 ms of messages on the server and send
   them as one. In a room of 100 with ten messages a second, that cuts
   deliveries by about 80%.
3. **Leave hidden tabs.** Disconnect after a few minutes in the background and
   refetch on return. This lowers connections and messages.
4. **Poll large, slow rooms.** An announcement channel read by thousands can
   refresh every 30 seconds through a cached request.

Keep the messages in a table in every case. Broadcast can replay stored
messages on private channels, up to 100 per request and for at most 72 hours,
which covers a short disconnect. It isn't the chat's history.

## When another service costs less

Services with a flat plan can win for large rooms. Pusher's $49 plan covers
500 connections and a million messages a day, and $99 covers 2,000 and 4
million; it also counts each delivery. Our 25-person rooms bill 1.2 million a
day, so they would need the $99 plan, close to Supabase's $87.50 for Realtime
alone. For the 5-person rooms Supabase costs less, and it checks access with
the policies you already have.

## Verify it

Open the organization's usage page and read "Realtime Messages" and "Realtime
Peak Connections" for a normal week. Divide billed messages by rows added to
your chat table. The result should be near your average room size. A much
higher number points to presence, database listeners or a server that
subscribes.

## On Gregale

Gregale (we run it) has [managed realtime](/docs/realtime) in beta on paid
plans: it holds the connection while your app is paused, and your app
publishes through an API. Presence and message history there are previews
released per account, so for a chat that depends on them today, Supabase is
the more complete choice. Regular WebSocket apps also run on Gregale, but an
open socket keeps the app running and billed.

Related: [Pusher and Ably alternatives](/articles/pusher-ably-alternatives-websockets-scale-to-zero),
[WebSocket, SSE or polling for chat](/articles/websocket-vs-sse-vs-polling-chat) and
[Supabase pricing for staging and previews](/articles/supabase-pricing-production-staging-previews).

Sources: Supabase on [Realtime
messages](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages),
[peak
connections](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-peak-connections),
[limits](https://supabase.com/docs/guides/realtime/limits) and
[presence](https://supabase.com/docs/guides/realtime/presence); [Pusher
pricing](https://pusher.com/channels/pricing/).
