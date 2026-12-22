**To test that your app survives sleep, put it to sleep, send one request,
write down what it answers, and do it again. Any value that comes back a second
time, but should be new, is a bug.** We did this on Gregale (we run it) with a
small order service. It gave out order number `c60ec3a3-24` three times in a
row, once after each wake. The ID it made inside the request was new every time.

| What the app returned         | Wake 1        | Wake 2        | Wake 3        |
| ----------------------------- | ------------- | ------------- | ------------- |
| Order number, made at startup | `c60ec3a3-24` | `c60ec3a3-24` | `c60ec3a3-24` |
| `crypto.randomUUID()`         | `9e4864ee…`   | `ddc573f9…`   | `3da1268c…`   |
| The time in the request       | `15:25:04`    | `15:25:10`    | `15:25:16`    |
| The time saved at startup     | `15:24:49`    | `15:24:49`    | `15:24:49`    |

## Why a wake is not a restart

Some platforms stop an idle app and start it again from the beginning. Your
startup code runs, so everything in it is new.

Others save the memory of the running app and load it again later. That is a
snapshot. It is faster, because the app doesn't start at all: it continues.
Fly.io's suspend, AWS Lambda SnapStart and Gregale work this way.

After a snapshot wake, your startup code has **not** run. Whatever it left in
memory is still there, as old as the snapshot. And every wake uses the same
snapshot, so two copies of your app can start with the same memory.

## The bug, in five lines

```js
import crypto from 'node:crypto';

const prefix = crypto.randomUUID().slice(0, 8);
let count = 0;
const nextOrder = () => `${prefix}-${++count}`;
```

This looks safe. Each start gets its own random prefix, so two servers never
collide. With snapshots, the prefix and the counter are both saved, and each
wake continues from the same place.

Make the value when you need it:

```js
const nextOrder = () => crypto.randomUUID();
```

Or let the database number your orders. It is the only part that sees all of
them.

## Test it by hand

Add a route that returns the values you want to check. Then run this loop:

```bash
for i in 1 2 3; do
  gregale app park my-api
  sleep 4
  curl -si https://my-api.gregale.app/check | grep -iE '^x-faas-wake:|order'
done
```

`park` puts the app to sleep now, so you don't have to wait. The
`x-faas-wake` header says how the app came back:

| Header     | Meaning                                         |
| ---------- | ----------------------------------------------- |
| `restored` | Woke from the snapshot; startup code didn't run |
| `cold`     | Started from the beginning                      |
| `hot`      | It was already awake                            |

Only `restored` tells you something about snapshots. Right after a deploy, the
first wake can be `cold` because the snapshot isn't ready. Ours was, and that
time the order number was different.

Don't run the loop on an app with customers. Each `park` makes the next visitor
wait for a wake. Use a preview or a test copy.

## Test it on every change

A scenario file does the same in CI, with a temporary copy of your app. The
tool is in beta on every plan.

```yaml
version: 1
scenarios:
  stock:
    project: my-api
    source: .
    timeout: 5m
    checks:
      - name: stock-answer
        method: GET
        path: /stock/mug
        expect: { status: 200, json: { '/available': 5 } }
```

```bash
gregale test --scenario stock --profile warm
gregale test --scenario stock --profile cold
gregale test --scenario stock --profile restored
```

`restored` fails if the app started from the beginning instead. So a pass means
the snapshot was really used. Run `cold` as well: a snapshot can be missing, and
then your app has to start the slow way.

## What to look for

| In your startup code              | After a wake                     | Do this                                 |
| --------------------------------- | -------------------------------- | --------------------------------------- |
| An ID, a prefix or a counter      | The same in every wake           | Make it per request, or in the database |
| A login token for another service | It may have expired              | Check its age before you use it         |
| A database connection             | The other side has closed it     | Use a pool, and drop old connections    |
| `const now = new Date()`          | Still the old time               | Read the clock when you need it         |
| Prices or settings read once      | As old as the snapshot           | Give them an age limit                  |
| `setInterval` for cleanup         | Doesn't run while the app sleeps | Use a scheduled job                     |

For connections, Gregale can call a route in your app after each wake, before
the first visitor gets through. Close old connections there, and the pool opens
new ones. The [reconnect guide](/docs/scale-to-zero-reconnect-after-wake) has
the code for Node.js, Python and Go.

Random numbers are a special case. A random generator lives in memory too, so
it can repeat after a wake. Gregale refreshes the ones in Node.js, Python and
Java, which is why the `randomUUID()` row above is new each time. Go's
`math/rand`, Ruby's `Random` and PHP's `mt_rand` are not refreshed. The
[list is here](/docs/container-randomness).

## What we tested

We ran both tests in production on December 22, 2026, on Node.js 24.

- **The order service** slept and woke four times. One wake was `cold` and three
  were `restored`. After each restored wake, the next two orders were number 24
  and 25. It doesn't begin at 1 because Gregale sends a few requests to warm the
  app up before it takes the snapshot.
- **A small stock service** passed `warm`, `cold` and `restored`. All three
  together took 57 seconds. The first request took 0.72 seconds after a snapshot
  wake and 1.06 seconds after a fresh start.
- **A shop with a Postgres database** didn't pass `restored`. Gregale started it
  from the beginning, so the snapshot wasn't tested. Its requests all worked, and
  the first took 2.3 seconds.

So we have not tested how a database pool behaves after a snapshot wake. The
advice about connections above comes from the documentation.

## How platforms differ

| Platform             | How an idle app comes back             | What its docs warn about                             |
| -------------------- | -------------------------------------- | ---------------------------------------------------- |
| Gregale              | Snapshot, or a fresh start if it can't | Connections, startup values, some random generators  |
| Fly.io suspend       | Snapshot, or a fresh start             | Clock can be behind for a moment; closed connections |
| AWS Lambda SnapStart | Snapshot taken when you publish        | Unique values made at startup; connections           |

Checked on December 22, 2026.

**Pick a fresh start when** your app keeps a lot of state from startup that you
can't change, or it starts in under a second anyway. Then there is little to
win with a snapshot. With Fly.io you choose between `stop` and `suspend`.

## Check it yourself

1. Search your code for values made outside a request: IDs, tokens, dates and
   connections.
2. Return them from a test route.
3. Sleep, wake and compare three times.
4. Fix what repeats, then add the `restored` test to CI.

## Sources

Gregale facts come from the runs above and the
[lifecycle test guide](/docs/scenario-tests-lifecycle). Others, checked December
22, 2026:
[Fly.io suspend and resume](https://docs.fly.io/reference/suspend-resume),
[AWS on uniqueness with SnapStart](https://docs.aws.amazon.com/lambda/latest/dg/snapstart-uniqueness.html),
[AWS SnapStart best practices](https://docs.aws.amazon.com/lambda/latest/dg/snapstart-best-practices.html).

## Related

- [What breaks when an app scales to zero](/articles/what-breaks-when-app-scales-to-zero)
- [Scale to zero without cold starts](/articles/scale-to-zero-without-cold-starts)
- [See what your app does when another service fails](/articles/test-app-when-dependency-fails)
- [What happens to random numbers after a wake](/articles/restore-one-snapshot-many-times-random-numbers)
