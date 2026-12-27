**When one sleeping service calls another sleeping service, your visitor waits for both. Gregale
wakes them at the same time, so the visitor waits only once.** For services of one project this
is already on. You don't set it up.

We measured it on December 26, 2026 with three services that call each other: `api` calls `auth`,
and `auth` calls `billing`. Each one needs 3 seconds to start, like a bigger framework does. All
three had to start from the beginning:

|                                  | First try | Second |  Third |
| -------------------------------- | --------: | -----: | -----: |
| **Woken together** (the default) |     5.5 s |  4.5 s |  6.0 s |
| **One after the other**          |    11.1 s | 11.2 s | 11.1 s |

That is about half the wait, for a visitor who comes right after a change.

## When it makes no difference

Usually a service doesn't start from the beginning. It continues from a saved copy of its memory,
and that takes about a tenth of a second. We measured that too, six times each, with all three
asleep:

|                         | Time until the answer |
| ----------------------- | --------------------- |
| **Woken together**      | 0.72 to 1.14 seconds  |
| **One after the other** | 0.96 to 1.15 seconds  |

With small services like these there is little left to save. So this helps you when a service is
slow to wake, when a chain is long, or when a saved copy isn't there, for example right after you
have changed a variable.

## See it, and switch it

```bash
gregale app wake-ahead api        # is it on, and what did it learn?
gregale app wake-ahead api off
gregale app wake-ahead api on
```

A change works after 30 seconds at most. By API it is `PUT /v1/apps/{slug}/service-wake-ahead`
with `{"enabled": true}`.

It is on for services of a project with the `project` service policy, which new projects have. It
is off for single apps and for previews of pull requests. What you choose always wins.

## How Gregale knows whom to wake

- **At first it asks your Compose file.** Until the app has woken 20 times, it wakes the services
  that you listed under `depends_on`.
- **Then it goes by what really happens.** From the 20th time on, a service is woken only if the
  app called it after at least half of its wakes, and found it asleep at least half of the time.
  A service that you listed but hardly ever call is left alone.
- **It has limits.** At most three services per wake, and two levels deep. So `api` wakes `auth`,
  and `auth` wakes `billing`.

`gregale app wake-ahead api` shows what was measured: who gets called, and how many services were
woken for nothing. `gregale app wake-timeline auth` shows `service.wake_ahead` as the reason when
this feature woke it.

## What it costs

There is no fee for it. A service that is woken early counts as running from that moment. If
nobody calls it, it goes back to sleep after its idle time, so a wrong guess costs you a few
minutes at most. Gregale leaves it out while the platform is busy (60% or more of its RAM ceiling in use),
and it never stops another app to make room.

You need two services for this, and that takes Hobby ($10 a month) or higher.

## Other ways to shorten the wait

- **Start faster.** The time a service needs to start counts more than anything else here.
- **Call in parallel.** If `api` needs both `auth` and `billing`, let it ask both at once.
- **Keep the first one awake** during busy hours: `gregale app api --min 1`. It costs running
  time.

If a wake takes longer than 1.5 seconds, a visitor with a browser sees a
[waking page](/articles/show-waking-up-page-during-cold-start) instead of an empty window.

## How other platforms compare

| Platform             | A sleeping service calls another sleeping service                                                                             |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Gregale**          | Those it usually calls are woken with it                                                                                      |
| **Railway**          | Traffic on the private network wakes the next one, one after the other. Users report that the first connection can be refused |
| **Fly.io**           | Fly Proxy starts a stopped machine when a request reaches it. For private apps you need Flycast. One after the other          |
| **Google Cloud Run** | Each service starts for its own requests. You can pay for a minimum number of instances that stay ready                       |
| **Render**           | Only free web services sleep, and each one wakes for its own request                                                          |

Checked on December 26, 2026:
[Railway](https://docs.railway.com/deployments/serverless) and
[a report in its forum](https://station.railway.com/feedback/connection-refused-when-service-sends-re-a0a97135),
[Fly.io](https://docs.fly.io/blueprints/autostart-internal-apps),
[Cloud Run](https://docs.cloud.google.com/run/docs/configuring/min-instances),
[Render](https://render.com/docs/free).

## Related

- [Let an app sleep without slow first visits](/articles/scale-to-zero-without-cold-starts)
- [Release several services together](/articles/atomic-multi-service-releases)
- [Run a Node.js API and a worker](/articles/nodejs-api-and-worker)
- [Docs: wake the services an app calls](/docs/service-wake-ahead),
  [apps with several services](/docs/multi-service#cold-starts-and-tracing) and [pricing](/pricing)
