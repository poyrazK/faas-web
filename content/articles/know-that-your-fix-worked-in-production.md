**Measure the failing route before the fix, measure the same route after it, and
wait until enough real requests have passed.** One successful click proves very
little. If a route fails one time in twenty, ten good requests in a row happen
60% of the time with the bug still there. On Gregale (we make it) you save the
failure as a file before you deploy the fix, and one command compares it with
the traffic afterward. In our run it said "recovered" after 474 requests without
an error. Before the fix, 115 of 456 had failed.

```sh
gregale debug bundle my-api --route 'GET /checkout' --output incident.json
# deploy the fix
gregale debug verify --from incident.json --wait 10m
```

| `GET /checkout` | Requests | Server errors | Share  |
| --------------- | -------- | ------------- | ------ |
| Before the fix  | 456      | 115           | 25.22% |
| After the fix   | 474      | 0             | 0.00%  |

## How many good requests are enough?

It depends on how often the route failed. This table shows how many requests in a
row must work before you can be 95% sure that the old failure rate is gone:

| The route failed | Good requests you need |
| ---------------- | ---------------------- |
| 1 time in 4      | 11                     |
| 1 time in 20     | 59                     |
| 1 time in 50     | 149                    |
| 1 time in 200    | 598                    |

For a rare failure you can't click that often. Use real traffic, or a small
load test, and count.

## Step 1: save the failure first

This is the step people skip, because the pressure is high and the fix looks
obvious. But after the deployment, the evidence of "before" is hard to get back.

```sh
gregale debug bundle my-api --route 'GET /checkout' --output incident.json
```

The file holds the route, the number of failures, the version that was live, and
links to failed requests. It takes a few seconds. If you don't know which route
is broken, use `--top-route` and Gregale picks the one with the most errors.

**Wait until it says `failing`.** We ran it too early on our first try. The
version was only two minutes old, so the file said `inconclusive`, and the
comparison later refused to use it: "the incident bundle must contain a
confirmed 5xx or latency observation". In the second run we needed three tries,
about seven minutes after traffic began.

If your users are suffering, go back to the last good version first and save the
evidence after that. A comparison is not worth ten more minutes of errors.

## Step 2: deploy the fix, then compare

```sh
gregale debug verify --from incident.json --wait 10m --output recovery.json
```

It finds out by itself when the new version took over. It then waits for a full
five minutes of traffic that belongs to the new version only. This matters,
because a window that includes the last bad minutes would mix the two.

There are three answers, and each has its own exit code, so a script can use
them:

| Answer        | Meaning                                                         | Exit code |
| ------------- | --------------------------------------------------------------- | --------- |
| Recovered     | At least 50 requests since the fix, with under 5% server errors | 0         |
| Still failing | The errors go on                                                | 1         |
| Inconclusive  | Too little traffic, or the fix isn't live yet                   | 2         |

Notice the 5% in the first row. "Recovered" means the outage is over. It doesn't
mean that nothing fails. If your bug hits one request in fifty, the answer is
"recovered" while the bug is still there. For a bug like that, read the numbers
in the report and use the table above.

## "Inconclusive" is a real answer

We ran the comparison once before the fix was deployed. It didn't say "still
failing". It said that the version from the incident is still serving, and
exited with 2. That's correct, because there was nothing to compare yet.

A quiet route gives the same answer. If ten people a day use it, send some
requests yourself, with a test account and without real orders.

## Step 3: check the parts this can't see

Server errors are only one way to be broken. Before you close the ticket:

- **Is the result right?** A page can answer 200 with a wrong total. Open it and
  look at the thing the customer complained about.
- **Is the damage repaired?** The fix stops new failures. The orders that failed
  an hour ago are still missing.
- **Did something else break?** See
  [which routes got slower after the deployment](/articles/which-routes-got-slower-after-deploy).
- **Will it come back?** Write a test that fails without the fix.

## Keep the proof

`--output recovery.json` saves the result. Attach it to the ticket, or print it
again later without asking the server:

```sh
gregale debug verify --report recovery.json
```

"0 of 474 requests failed between 10:38 and 10:43" ends a discussion much faster
than "it works for me".

## What we tested

We ran this on production on December 23, 2026, with a small Node.js 24 app that
answered about one in four `/checkout` requests with an error. A script sent
about 1.5 requests a second the whole time.

- The incident file was usable at 10:37:19 UTC, with 115 errors in 456 requests.
- The fix was live at 10:37:43.
- The answer "recovered" came at 10:43:36, almost six minutes later. The command
  waited on its own, and exited with 0.
- The report didn't name the cause. It said there was too little evidence for
  that, although our app does write the reason into its answer.

We didn't test a slow route, only a failing one, and we didn't try the check
from an AI agent.

## How the options compare

| Option                       | What it tells you                               | Good to know                                                |
| ---------------------------- | ----------------------------------------------- | ----------------------------------------------------------- |
| `gregale debug verify`       | The same route, before and after                | An exit code for scripts; only for apps on Gregale          |
| Sentry, resolve in a release | If the same error comes back in a newer version | Reopens the issue for you; no news can also mean no traffic |
| A dashboard                  | A line that goes down                           | You have to remember which line and which minute            |
| A smoke test after deploy    | If a few chosen requests work now               | Fast; misses failures that happen only sometimes            |
| Asking the customer          | If their problem is gone                        | The only one that checks what they meant                    |

Checked on December 23, 2026.

**Choose Sentry when** you want to know next month that an old bug is back. It
follows one error over many releases. The two work well together: compare now,
and let Sentry watch later.

## Check it yourself

1. Take a test app and let one route fail for one in four requests.
2. Send it a request every second for five minutes, and save the incident.
3. Deploy the fix and run the comparison with `--wait 10m`.
4. Run `echo $?`. It should print 0.
5. Do it again without the fix. It must not say "recovered".

## Sources

Gregale facts come from the run above and
[the guide to checking a fix](/docs/debug-verify). The table with good requests
is plain probability: the share that works, multiplied by itself for each
request, until less than 5% is left. Others, checked December 23, 2026:
[Sentry: issue states and resolving in a release](https://docs.sentry.io/product/issues/states-triage/).

## Related

- [Which routes got slower after a deployment](/articles/which-routes-got-slower-after-deploy)
- [Find the cause of a server error in production](/articles/debug-production-5xx-crash-snapshots-and-profile-diffs)
- [Check a release and confirm which version is serving](/articles/verify-production-deployment)
