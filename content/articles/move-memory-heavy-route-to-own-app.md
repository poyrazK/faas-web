**If one route needs far more memory than the others, move it to its own app.
Then only that app is large, and it runs only while someone uses it.** A PDF
report or a data export is the usual case. We tested this on Gregale (we run it)
with a small web app. One report route needed about 680 MB, and the rest needed 70. After the move, the main app went from 1,024 MB to 128 MB.

|                       | Before        | After: main app | After: report app               |
| --------------------- | ------------- | --------------- | ------------------------------- |
| Memory                | 1,024 MB      | 128 MB          | 896 MB                          |
| Runs when             | Anyone visits | Anyone visits   | Someone asks for a report       |
| 100 hours of visitors | 101 GB-hours  | 13 GB-hours     | About 0.5 GB-hours, 100 reports |

The last row is a calculation from the memory sizes and a 21-second report, not a
bill.

## Why one route sets the price

You choose the memory for a whole app, not for a route. If a report needs 600 MB
for 20 seconds, every copy of your app needs that much room all the time, also
while it only answers small requests.

Hosts charge for the memory you set, or for the memory you use while running.
Either way, one route that someone opens four times a day can decide the bill
for all the others.

It is also a risk. When the report runs out of memory, the system stops the
whole app, and every visitor on it gets an error.

## Find the route first

Don't guess. The slowest route is often not the largest one.

```bash
gregale metric resources my-app --since 24h
```

This is what we saw after 11 minutes of traffic:

```text
ROUTE        MEM PEAKS  SOLE  RUNS IN  P95 WITH  P95 WITHOUT  CPU PEAKS  REQUESTS
GET /        100%       0     100%     679 MB    0 MB         100%       84
GET /report  100%       0     27%      679 MB    68 MB        75%        3
```

Look for two things together: a high number under `MEM PEAKS` and a low number
under `RUNS IN`. Here `/report` was there each time memory jumped, but it ran in
only 27% of the minutes. Without it, the app needs 68 MB.

A route that runs all the time is not a good one to move, because its new app
would be awake just as long.

On another host, log the memory at the start and end of each request for a day:

```js
app.use((req, res, next) => {
  const before = process.memoryUsage().rss;
  res.on('finish', () => {
    const mb = Math.round((process.memoryUsage().rss - before) / 1048576);
    if (mb > 100) console.log({ route: req.path, mb });
  });
  next();
});
```

It is rough, because requests that run at the same time share the memory. But a
600 MB jump is hard to miss.

## Move it

`--suggest` reads the same numbers and proposes a move. It is in beta, from the
Hobby plan.

```bash
gregale app scale my-app --suggest
```

```text
Suggested split: GET /report was in flight for 3 of the app's 3 memory peaks
(100%) but ran in only 27% of minutes; without it the app peaks near 69 MB
  my-app now: 1024 MB. Without the route: 128 MB. The route on its own: 896 MB.
```

If you agree, let it do the work:

```bash
gregale app scale my-app --suggest --apply-split
gregale app scale my-app --split-status
```

It makes a second app from the same build, with the same variables, secrets and
database. Then it sends the route there and makes the first app smaller. The
address doesn't change, so your visitors and your code don't notice.

To go back, use the ID from `--split-status`:

```bash
gregale app scale my-app --undo-split SPLIT_ID
gregale app restart my-app --fresh --wait
```

You can do the same by hand on any host that can send one path to another
service. Deploy the same code twice, give one copy more memory, and point
`/report` at it.

## Memory that never comes back

Our first test app had this problem. Its report route used 700 MB inside the
main Node.js process, and the memory stayed high after the report was done.
Gregale still suggested a split, because the report also used all the CPU. But
both apps would have kept 1,024 MB, so it saved nothing.

The second one ran the report in its own process:

```js
const report = spawn(process.execPath, ['report.js']);
```

When that process ends, the system gets all its memory back. This helps even if
you never split the app. If you make PDFs with a headless browser, close the
browser after each one for the same reason.

## When not to split

- **The route runs all day.** Both apps are then awake, and you pay for two.
- **It shares memory with other routes,** such as a cache or a session kept in
  the process. The new app has its own memory and doesn't see it.
- **You can make it need less.** Read the data in parts and write the file while
  you read. That is better than any split, but more work.
- **It takes minutes, not seconds.** Then it should be a
  [background job](/articles/batch-jobs-fan-out-retry-failed-inputs#download-the-files-after-the-job-is-done), not a request.

## What we tested

We ran this in production on December 22, 2026: a Node.js 24 app with 1,024 MB,
11 minutes of light traffic, and three reports that each held 600 MB for 20
seconds.

- **The move took five minutes,** almost all of it for the new app's deployment.
- **Both routes worked at the old address.** `/report` came from the new app and
  took 22 seconds, one more than before. The new app's own address answered
  `404`, because it only takes requests from the first app.
- **The first app shrank at its next start.** The copy that was already running
  kept 1,024 MB until it went to sleep. The next one had 128 MB.
- **Undoing took about a second, but needs a restart.** The route went back and
  the new app was deleted. The copy that was running still had 128 MB, so the next
  report failed with `500`. Restart the app right after an undo.

We didn't test an app with a database, visitors during the move, or many
requests at the same time.

## How the options compare

| Option                | Memory for one route                  | Good to know                                      |
| --------------------- | ------------------------------------- | ------------------------------------------------- |
| Gregale route split   | A second app, suggested from real use | Beta; not for previews or apps in a project       |
| Fly.io process groups | A size for each group of machines     | You choose the size and send the traffic yourself |
| Google Cloud Run      | A second service, up to 32 GiB        | A load balancer sends the path to it              |
| Vercel Functions      | One size for the whole project        | 2 GB, or 4 GB on Pro                              |

Checked on December 22, 2026.

**Pick another one when** the route needs more memory than your Gregale plan
gives one app: 512 MB on Hobby, 1,024 MB on Pro, 2,048 MB on Scale. Cloud Run
goes up to 32 GiB.

## Check it yourself

1. Read the memory of each route for one normal day.
2. Open the heavy route once and see whether memory goes down after it.
3. Split it, then open the route and three others through the old address.
4. Compare the memory of both apps after a week. Undo it if the route's app is
   awake most of the time.

## Sources

Gregale facts come from the runs above and the
[route split guide](/docs/route-splits). Others, checked December 22, 2026:
[Fly.io process groups](https://docs.fly.io/launch/processes),
[Cloud Run memory limits](https://docs.cloud.google.com/run/docs/configuring/services/memory-limits),
[Google Cloud URL maps](https://docs.cloud.google.com/load-balancing/docs/url-map),
[Vercel Functions memory](https://vercel.com/docs/functions/configuring-functions/memory).

## Related

- [JavaScript heap out of memory](/articles/javascript-heap-out-of-memory)
- [What a container costs when it is mostly idle](/articles/docker-container-hosting-cost-duty-cycle)
- [Exit code 137 and running out of memory](/articles/exit-code-137-oomkilled)
- [Put several functions behind one URL](/articles/several-functions-behind-one-url)
- [How much memory does my app need?](/articles/how-much-memory-does-my-app-need)
