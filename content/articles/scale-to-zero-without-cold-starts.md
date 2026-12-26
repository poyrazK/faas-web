**An app that slept on Gregale answered its first request in 173 ms at the median, and the
next one in 9 ms.** That is measured by a client on the same network in Canada, connection
included. It is quick because the app doesn't start again. Gregale saves the running program
to disk and continues it.

We measured this on December 26, 2026, with a small Node.js API. A second app on Gregale
called it. Before each round we put the API to sleep:

| 12 rounds, from Canada       | Median | Fastest | Slowest |
| ---------------------------- | -----: | ------: | ------: |
| First request after sleeping | 173 ms |  161 ms |  304 ms |
| The request right after it   |   9 ms |    7 ms |  112 ms |

From a laptop in Istanbul, the first request took 629 ms and the next one 472 ms. Most of
that is the distance to Canada. **Waking the app added about 157 ms.**

The API also reported when its process had started. After 17 sleeps it was still the same
time. It had started once, on the first deploy.

## Why other apps are slow after a quiet hour

"Scale to zero" means that an app doesn't run, or cost anything, while nobody uses it. The
problem is the first visitor. On many hosts, that visitor waits for a full start: the
machine, the runtime, your framework, your settings, the database connection. A big
framework needs several seconds for that.

Gregale does the start once, when you deploy, and takes a snapshot of the running app. A
sleeping app is a file on a disk. Waking it means reading its memory back.

## The three ways an app rests

| State      | When                                                     | The next request                 | You pay |
| ---------- | -------------------------------------------------------- | -------------------------------- | ------- |
| **Paused** | About a second after the last request                    | Continues in about a millisecond | Nothing |
| **Frozen** | After the idle time, if the machine has room             | Continues in a few milliseconds  | Nothing |
| **Parked** | After that. The memory is on disk and nothing is running | Comes back from the snapshot     | Nothing |

So a visitor who clicks every few seconds never meets a wake. From Istanbul, a request after
three quiet seconds took 481 ms, the same as with the app running.

The [idle time](/docs/scale-to-zero-idle-timeout) is 1 minute on Free and Hobby, 5 on Pro and
10 on Scale. You can change it.

## A whole idle hour

On December 15 we left a small Go API with 256 MB completely alone and let Gregale decide
what to do with it. Each row is one try:

| Minimum idle time | First byte | Next request, first byte | What Gregale recorded          |
| ----------------- | ---------: | -----------------------: | ------------------------------ |
| 1 min             |    76.5 ms |                  19.6 ms | Same instance                  |
| 10 min            |   122.9 ms |                   8.6 ms | Same instance                  |
| 60 min            |   371.1 ms |                  89.1 ms | New instance, snapshot restore |

In the last row, 206 ms went into looking up the address. The snapshot itself took 69 ms.

The same week we compared two places, 12 rounds each:

| Client             | First byte after restore | First byte on next request | Platform restore |
| ------------------ | -----------------------: | -------------------------: | ---------------: |
| Canada, on Gregale |                   206 ms |                      30 ms |          81.3 ms |
| Istanbul, Türkiye  |                   843 ms |                     594 ms |          81.0 ms |

You can check our numbers. The [requests (CSV)](/examples/regional-http.csv), the
[wake records (JSON)](/examples/regional-http.json) and
[the app with the probe (ZIP)](/examples/regional-http.zip) are public.

## Two older tests

On December 14 we timed `gregale invoke`, which includes starting the command and signing in.

| Idle time | First call | Right after |
| --------- | ---------: | ----------: |
| 1 min     |    1306 ms |      710 ms |
| 10 min    |    1015 ms |      686 ms |
| 60 min    |    1151 ms |      634 ms |

Files: [CSV](/examples/idle-http.csv), [JSON](/examples/idle-http.json),
[ZIP](/examples/idle-http.zip).

In our [published study](/research/firecracker-snapshot-restore-ssd-2026-09-09) with a
10-second idle timeout, 100 snapshot restores of a 256 MiB app took 95 ms at the median and
138 ms at p95, with 149 ms at worst. That clock stops inside Gregale, before the answer
reaches a client.

Bigger frameworks take longer. We compared
[Go, Node.js, Bun, FastAPI and Spring Boot](/articles/cold-start-times-by-language), and you can
[see the five side by side](/articles/cold-start-times-by-language#compare-latency).

## Measure your own app

```bash
gregale app park my-api
curl -sS -o /dev/null -w 'first byte: %{time_starttransfer}s  %header{x-faas-wake}\n' \
  https://my-api.gregale.app/
```

Run the `curl` twice. The first answer says `restored`, the second one `hot`. If you see
`cold`, there was no snapshot to use, and Gregale did a full start instead. It then makes a
new snapshot for the next time.

`gregale app wake-timeline my-api WAKE_ID` shows where the time went, step by step.

## What to watch out for

- **Old connections.** A database connection from before the sleep may be closed. Use a
  library that connects again, or let Gregale
  [call your app after a wake](/docs/scale-to-zero-reconnect-after-wake).
- **Values made at the start.** They come back too, because the start isn't repeated. Our
  [checklist](/articles/test-app-survives-sleep-and-wake) shows how to find them.
- **Work in the background.** An app that is busy doesn't sleep, and you pay for it.
- **When 173 ms is too long,** keep one copy running on Pro or Scale with
  `gregale app my-api --min 1`. You pay for the time it runs.

## Other hosts

| Host                                                                                  | While idle                                                                  | The next request                                                                         |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [Gregale](/docs/scale-to-zero)                                                        | Paused, then saved to disk with its memory                                  | Continues from memory or from the snapshot                                               |
| [Fly.io](https://fly.io/docs/reference/suspend-resume/)                               | Can suspend a machine with its memory                                       | A few hundred ms by its own account, or a cold start of about 2 seconds or more          |
| [AWS Lambda](https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html)             | SnapStart saves the state after the start, when you publish a version       | New copies begin from that state                                                         |
| [Google Cloud Run](https://docs.cloud.google.com/run/docs/about-instance-autoscaling) | Stops all copies. You can pay to keep some warm                             | Waits until a container has started                                                      |
| [Railway](https://docs.railway.com/deployments/serverless)                            | Sleeps 5 to 10 minutes after the last outbound traffic, if you turn this on | Starts the service again. Its documentation warns that the first request may get a `502` |
| [Render](https://render.com/docs/free)                                                | Free services stop after 15 minutes                                         | About a minute, by its own account                                                       |

We checked these pages on December 26, 2026, and measured only Gregale. For prices, see
[which platforms scale to zero](/articles/which-hosting-platforms-scale-to-zero).

This works on every plan, and you don't turn anything on. Read
[how scaling to zero works](/docs/scale-to-zero), or
[why every app can use the same snapshot format](/articles/why-every-vm-has-the-same-ip).
