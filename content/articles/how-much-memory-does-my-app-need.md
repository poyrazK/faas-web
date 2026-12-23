**Measure the app under real load, take the highest number, and add about a
third.** A small Node.js API usually needs between 100 and 200 MB, but only a
measurement tells you about yours. Our test shop, a Node.js app with a Postgres
driver, used 105 MB at rest and 106 MB after 200 searches with 20 at a time. It
had 512 MB, so 256 MB would have been enough.

```js
// Add this to a private route and call it during a load test.
const { rss, heapUsed } = process.memoryUsage();
console.log({
  rssMB: Math.round(rss / 1048576),
  heapMB: Math.round(heapUsed / 1048576),
});
```

## Which number counts

A process has several memory numbers, and they differ a lot.

| Number     | What it is                                | Use it for                  |
| ---------- | ----------------------------------------- | --------------------------- |
| `rss`      | All memory the process holds              | Choosing the size           |
| `heapUsed` | Only JavaScript objects                   | Finding a leak in your code |
| `external` | Buffers and other memory outside the heap | Explaining a large `rss`    |

The limit of a container or a small VM counts everything, so compare it with
`rss`. An app can run out of memory while its heap looks small. That happens
with image resizing, PDF tools and large uploads, because they live outside the
heap.

In Python use `resource.getrusage(resource.RUSAGE_SELF).ru_maxrss`. It gives the
highest value since the start, in kilobytes on Linux.

## Measure it in ten minutes

1. Start the app and read `rss` after one request.
2. Send normal traffic: 20 requests at a time for some minutes, on your most
   used routes. Read `rss` again.
3. Now call the worst route: the large export, the photo upload, the report over
   a whole year. Call it three times at once.
4. Take the highest number and add a third.

Most apps have one route that needs much more than the rest. If that route sets
the size, you pay for it all day. It may be better off
[in its own app](/articles/move-memory-heavy-route-to-own-app).

## Memory that grows while the app is quiet

If `rss` goes up with every round and never comes down, more memory won't help.
It only moves the crash from Tuesday to Friday. Common reasons are a cache
without a limit, a list that collects something for every request, and event
listeners that are added again and again.

One jump at the start is normal. Node.js keeps memory it has used once, because
it will need it again.

## What happens when it runs out

The system ends the process. There is no error in your code and often no last
line in the log. Requests that were running get a `502`.

We tried it: we let the app collect about 400 MB of data with a limit of 512 MB.
The request failed with `502`, and the next request was answered by a new
instance. `gregale app health shop --explain` then said:

```text
Reason: 2 out-of-memory kills in the last 24 hours; the newest reached
449 MB on a 512 MB limit.
```

The process was ended below 512 MB, because the operating system in the small VM
needs a part of the memory too. Plan with that.

Let an alert tell you, so that you don't hear it from a customer:

```sh
gregale alert create --app shop --name "Out of memory" \
  --metric oom_kills --comparison gt --threshold 0 --window-spec 1h \
  --channel <channel-id>
```

## Change the size

```sh
gregale app scale shop --plan --size small    # shows the change only
gregale app shop --ram 256
```

On Gregale (we make it) an app without a size gets 512 MB, or 256 MB on Free.
The plan sets the largest size: 512 MB on Hobby, 1,024 MB on Pro and 2,048 MB on
Scale. You pay for the size you choose while the app runs, so half the size is
about half the compute cost. On a busy host a smaller app also gets a smaller
share of the processor, so look at your response times after the change.

Go down one step at a time, and look at the alert for a week before the next
one.

## What we tested

We ran this on production on December 23, 2026:

- The shop app used 105 MB at rest and 106 MB after 200 searches, 20 at a time.
- A tiny app without a database answered 100 of 100 requests with 128 MB, ten at
  a time.
- Holding 400 MB of buffers with a limit of 512 MB ended the instance. The
  request got `502`, and the next one worked.
- The alert reached our webhook within about a minute.

We tested Node.js only. Java apps usually need more at the start.

## How other platforms show it

| Platform | Where to look                  | Good to know                                       |
| -------- | ------------------------------ | -------------------------------------------------- |
| Gregale  | `gregale app health --explain` | Shows the peak of the last kill                    |
| Heroku   | Error R14 in the log           | The app gets slow first, because it starts to swap |
| Render   | Metrics page of the service    | In MB or as a percentage of the plan               |
| Docker   | `docker stats`                 | A process that was ended leaves exit code 137      |

Checked on December 23, 2026.

## Check it yourself

1. Read `rss` on production now, not on your laptop.
2. Write down the worst route and measure it alone.
3. Set the size to the highest value plus a third.
4. Create the alert.
5. Measure again after the next large feature.

## Sources

Gregale facts come from the run above, [the plans page](/docs/plans) and
[the out-of-memory alert guide](/docs/alerts-out-of-memory). Others, checked
December 23, 2026:
[Heroku on Node.js memory](https://devcenter.heroku.com/articles/node-memory-use),
[Render service metrics](https://render.com/docs/service-metrics).

## Related

- [Exit code 137: what it means and how to fix it](/articles/exit-code-137-oomkilled)
- [Move a memory-heavy route to its own app](/articles/move-memory-heavy-route-to-own-app)
- [Why we bill plan memory and not measured memory](/articles/why-we-bill-plan-memory-not-measured-memory)
