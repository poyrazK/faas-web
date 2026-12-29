**Gregale runs a Redis-compatible cache next to your app, and one command adds it.** You get
a private address in `REDIS_URL`, and every Redis library works with it. When nobody uses
the cache it goes to sleep, and its keys are still there when it wakes up.

We gave a small Node.js API a cache in production on December 26, 2026:

| What we did                                       | What happened                                                |
| ------------------------------------------------- | ------------------------------------------------------------ |
| Deployed a new app with a cache                   | 42 s, with the cache created and `REDIS_URL` set             |
| Counted a visit                                   | 0.5 to 0.8 ms, measured in the app                           |
| Opened a slow report                              | 1,202 ms the first time, 0.7 ms from the cache after that    |
| Tried a wrong password seven times in a minute    | Tries 6 and 7 were refused. Another user was not affected    |
| Left it alone until the cache slept, then counted | The counter went on from 12 to 13. That one call took 145 ms |
| Restarted the cache                               | The counter went on from 14 to 15                            |

The cache is [Valkey](https://valkey.io), the open-source fork of Redis that most hosts use
now.

## Add it

From the folder of your app:

```bash
gregale add redis --app my-api
gregale deploy --name my-api
```

The first command writes three lines into `gregale.yaml`, so the cache is part of your
project and your teammates can see it:

```yaml
caches:
  - cache: my-api-redis
    create: true
```

The deploy creates the cache if it isn't there yet. Your app starts with `REDIS_URL` already
set, so the first version works.

## Three things to do with it first

**Limit login tries.** If you count in the memory of your app, every copy of the app has its
own number, and a deploy sets it back to zero. In the cache there is one number for all of
them. This is the code we ran:

```js
import { createClient } from 'redis';

const redis = createClient({
  url: process.env.REDIS_URL,
  socket: { reconnectStrategy: (n) => Math.min(n * 100, 2000) },
});
redis.on('error', (e) => console.log('redis', e.message));
await redis.connect();

async function mayTry(email) {
  const key = `tries:${email}`;
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, 60);
  return n <= 5; // at most 5 tries a minute
}
```

**Keep the answer of a slow query.** Ask the cache first. If it has nothing, do the slow work
and save the result with an end date:

```js
async function report() {
  const saved = await redis.get('report');
  if (saved) return JSON.parse(saved);
  const fresh = await buildSlowReport();
  await redis.set('report', JSON.stringify(fresh), { EX: 3600 });
  return fresh;
}
```

**Keep sessions**, so that a deploy doesn't sign everybody out. Most web frameworks have a
Redis session store that only needs the address.

Keep the `reconnectStrategy` line, or the same setting in your library. A resize or an update
closes open connections, and your app should connect again by itself.

## What is kept, and what isn't

| What happens                           | Your keys                                                                   |
| -------------------------------------- | --------------------------------------------------------------------------- |
| The cache sleeps and wakes             | Kept                                                                        |
| You restart it                         | Kept                                                                        |
| You resize it, or it gets a new Valkey | Kept. Writes wait during the change, once for 30 seconds in an earlier test |
| It crashes, or its machine fails       | **Lost.** It starts empty                                                   |

So use it for things you can build again. Orders and users belong in
[Postgres](/features/managed-postgres), and files in [object storage](/docs/object-storage).

Keys with an end date still end on time while the cache sleeps.

## What it costs

A cache is on every paid plan: one on Hobby, three on Pro and ten on Scale. It uses the same
compute hours as your apps, and only while it runs. Hobby costs $10 a month and includes 200
GB-RAM-hours. Usage past the allowance costs $0.05 per GB-RAM-hour, up to your spending limit.

| Cache size | Memory it runs with | GB-RAM-hours a month if it never sleeps |
| ---------: | ------------------: | --------------------------------------: |
|      32 MB |              100 MB |                                about 77 |
|     128 MB |              208 MB |                               about 154 |
|     256 MB |              352 MB |                               about 257 |

The memory it runs with is larger than the cache, because Valkey needs room to work. You
don't have to calculate it. `gregale redis get` prints it for your cache:

```text
Billed:    208 MB VM while running (about 154 GB-h a month if it never parks)
Used:      899.7 KiB of 128.0 MiB (0.7%)
```

It sleeps after 15 minutes without traffic. You can choose from 5 minutes to 24 hours with
`--idle-timeout`. A library that only sends `PING` doesn't keep it awake. A subscriber or a
worker that waits for the next job does.

## Compared with other hosts

| Host             | Smallest paid cache                                                     |
| ---------------- | ----------------------------------------------------------------------- |
| **Gregale**      | Part of the $10 plan: one cache of up to 384 MB                         |
| **Render**       | $10 a month for 256 MB                                                  |
| **Heroku**       | At most $3 a month for 25 MB, or $15 for 50 MB                          |
| **Upstash**      | $0.20 for 100,000 commands plus $0.25 per GB, or $10 a month for 250 MB |
| **Railway**      | A Redis container that you run, $10 a month per GB of memory            |
| **DigitalOcean** | $15.15 a month for 1 GiB                                                |

Checked on each host's own pages on December 26, 2026:
[Render](https://render.com/pricing), [Heroku](https://elements.heroku.com/addons/heroku-redis),
[Upstash](https://upstash.com/pricing/redis),
[Railway](https://docs.railway.com/reference/pricing/plans),
[DigitalOcean](https://www.digitalocean.com/pricing/managed-databases).

**Choose another host** when the data must survive a crash. Render's paid caches, Heroku's
Premium plans and Upstash write to disk, and Gregale's don't. The same goes when you need more than 512 MB or
copies in several regions, or when something outside Gregale has to connect. A Gregale cache
has no public address.

**Know who can read it.** A cache has no password. Apps outside a project can reach every
cache in your account. Put apps into [projects](/docs/multi-service) when one must not see the
data of another.

Caches are in beta. Commands that change the server itself, such as `CONFIG` and `SAVE`, are
refused. Scripts, streams, transactions and pub/sub work. The
[cache documentation](/docs/redis) has all settings, and the
[feature page](/features/redis-compatible-cache) shows another test run.
