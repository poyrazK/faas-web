**GraphQL subscriptions stop reaching some clients as soon as the server
runs on two replicas, because the default pub/sub lives in one process's
memory. A mutation on replica A publishes only to subscribers on replica
A. Give `createPubSub` a Redis event target in GraphQL Yoga (or a Redis
`PubSub` in Apollo Server), publish to a topic per tenant or per record,
and refetch current state when a client resubscribes.**

```ts
import { createPubSub } from 'graphql-yoga';
import { createRedisEventTarget } from '@graphql-yoga/redis-event-target';
import { Redis } from 'ioredis';

const pubSub = createPubSub({
  eventTarget: createRedisEventTarget({
    publishClient: new Redis(process.env.REDIS_URL),
    subscribeClient: new Redis(process.env.REDIS_URL),
  }),
});

const resolvers = {
  Mutation: {
    updateOrder: (_, { id, status }, ctx) => {
      const order = { tenant: ctx.tenant, id, status };
      pubSub.publish('orderUpdated', ctx.tenant, order); // topic orderUpdated:<tenant>
      return true;
    },
  },
  Subscription: {
    orderUpdated: {
      // ctx.tenant comes from the verified session, never from an argument
      subscribe: (_, __, ctx) => pubSub.subscribe('orderUpdated', ctx.tenant),
      resolve: (order) => order,
    },
  },
};
```

## What we saw

GraphQL Yoga 6.2.0, graphql 17.1.0, @graphql-yoga/redis-event-target
4.0.0 and ioredis 6.2.0 on Node 26.5, with Redis 8.4, on 20 December 2026.
Two replicas, `a` and `b`, each had two subscribers from tenant `acme` and
one from tenant `globex`, over Server-Sent Events (Yoga's default). We
sent 100 `updateOrder` mutations as `acme` to replica `a`, 100 ms apart.

| Pub/sub                              | `acme` on `a` | `acme` on `b` | `globex` subscribers   |
| ------------------------------------ | ------------- | ------------- | ---------------------- |
| `createPubSub()`, in memory          | 100 of 100    | 0 of 100      | not checked            |
| Redis event target, topic per tenant | 100 of 100    | 100 of 100    | 0                      |
| Redis event target, one shared topic | 100 of 100    | 100 of 100    | 100 of `acme`'s events |

The in-memory run raised no error: subscribers on `b` stayed connected and
received nothing. With Redis, `PUBSUB NUMSUB orderUpdated:acme` returned 2:
one Redis subscription per replica per topic, not one per client. When the
last client on a replica closed, the event target unsubscribed and the
count went to 0.

The shared-topic run is the dangerous one. With one `orderUpdated` topic
for everybody and no filter, `globex`'s subscribers on both replicas
received all 100 of `acme`'s order events.

Then we restarted `b` at event 30 with `SIGTERM`, and let its clients
resubscribe every 0.2 seconds:

| Moment                        | `NUMSUB orderUpdated:acme` |
| ----------------------------- | -------------------------- |
| Before the restart            | 2                          |
| Right after `b` exited        | 1                          |
| After `b`'s clients were back | 2                          |

`b`'s subscribers received 95 of 100 events: 30 to 34 were published while
they had no subscription, and Redis pub/sub doesn't keep messages for
anyone. There were no duplicates.

## Why subscribers miss events

### 1. The default pub/sub is per process

Both Yoga's `createPubSub()` and the `PubSub` class from
`graphql-subscriptions` used in Apollo's examples keep subscribers in
memory. Each replica has its own list, so a publish reaches only the
replica that handled the mutation.

### 2. A reconnecting client misses what was published meanwhile

Redis pub/sub delivers to whoever is subscribed at that moment. During a
deploy or a network blip, events go nowhere. Have the client refetch the
current state with a query when it resubscribes, or use a store that
keeps history, such as a Redis stream.

### 3. Topics that are too broad leak data

A subscription's resolver decides who gets an event. Publishing every
tenant's events to one topic and relying on the client to ignore the rest
sends private data over the wire. Put the tenant or record id in the
topic, or filter on the server before an event leaves.

### 4. The tenant comes from the request

Take the tenant or user from the verified session or token in the
context, as above. A subscription argument like `tenant: "acme"` lets any
caller subscribe to anyone's topic.

## Shared pub/sub options

Checked 20 December 2026, against the GraphQL Yoga and Apollo Server
subscription docs:

| Server        | Default pub/sub                       | Across replicas                                                                                      |
| ------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| GraphQL Yoga  | `createPubSub()`, in memory           | Pass an `eventTarget`: Redis built in, or your own (Kafka and others)                                |
| Apollo Server | `PubSub` from `graphql-subscriptions` | Docs call it not recommended for production; swap in a library such as `graphql-redis-subscriptions` |

## On Gregale

On Hobby, Pro and Scale an app can run 2, 5 or 20 instances, so a
subscription server that may scale past one needs a shared pub/sub.
Redis-compatible caches are in beta on those plans, pub/sub works, and a
connection with a pub/sub subscription keeps the cache running. For
subscriptions over Server-Sent Events, enable response streaming with
`gregale app my-api --streaming-enabled` (Hobby and above); for
`graphql-ws`, enable WebSockets with `--websocket-enabled`. An open stream
is a running request, so the instance stays up, and is billed, while any
client is subscribed.

Related: [Django Channels across multiple replicas](/articles/django-channels-redis-multiple-replicas),
[Socket.IO across multiple nodes with Redis](/articles/socket-io-redis-adapter-multiple-nodes),
[Redis Streams vs pub/sub](/articles/redis-streams-vs-pub-sub)
and [streaming SSE from FastAPI](/articles/websockets-sse-scale-to-zero#streaming-a-short-answer-from-fastapi).

Sources: GraphQL Yoga's [subscriptions docs](https://the-guild.dev/graphql/yoga-server/docs/features/subscriptions)
and Apollo Server's [subscriptions docs](https://www.apollographql.com/docs/apollo-server/data/subscriptions),
checked 20 December 2026. Results reproduced locally with GraphQL Yoga
6.2.0, graphql 17.1.0, @graphql-yoga/redis-event-target 4.0.0, ioredis
6.2.0 and Redis 8.4.0.
