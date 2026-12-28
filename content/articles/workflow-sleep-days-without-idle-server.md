**To wait days between two steps without a server sitting idle, the wait has
to live in the workflow engine, not in your process. On Gregale, `await
wf.sleep('trial_reminder', '3d')` records a timer and ends the call. The app
pauses about a second later and is not billed while it pauses or parks. When
the timer fires, Gregale calls the workflow again and it continues after the
sleep.** A sleep can last up to 30 days on Hobby, 90 on Pro and 365 on Scale.
In our test a 2-minute sleep ended exactly on time.

## Why `setTimeout` and `time.sleep` don't work

A sleep inside a request or a worker process holds that process, and its
memory, for the whole wait. A deploy, a crash or a scale-down loses the timer
and everything after it. The usual workarounds each add a moving part:

- **A cron that polls a table** of "due at" rows. It needs a state column per
  step, a lock so two runs don't pick the same row, and its own retry logic.
- **A delayed job in a queue** (Redis, SQS). That covers one wait, but a
  flow with several waits becomes a chain of jobs that pass state along.
- **An always-on worker** with a scheduler library. Its timers are lost when
  it restarts, unless they live in a database.

A durable workflow keeps the timer and the results of the steps so far, so
your code reads top to bottom.

## Write the sleep

Node:

```js
const trialFollowup = defineWorkflow('trial_followup', async (user, wf) => {
  await wf.step('welcome_email', ({ idempotencyKey }) =>
    email.send(user.id, 'welcome', { idempotencyKey })
  );
  await wf.sleep('trial_reminder', '3d');
  const usage = await wf.step('check_usage', () => db.usage(user.id));
  if (usage.projects === 0) {
    await wf.step('nudge_email', ({ idempotencyKey }) =>
      email.send(user.id, 'nudge', { idempotencyKey })
    );
  }
  await wf.sleep('trial_end', '11d');
  await wf.step('convert_or_expire', () => billing.endTrial(user.id));
});
```

Python durations are seconds, a `timedelta` or strings such as `"3d"`:
`await wf.sleep("trial_reminder", "3d")`. Go takes a `time.Duration`:
`wf.Sleep("trial_reminder", 72*time.Hour)`.

Read the clock inside a step, not around the sleep. The function runs again
from the top each time it resumes. Recorded steps return their saved results
at once, but a bare `Date.now()` outside a step gives a new value on every
replay.

## What happens during the sleep

1. The call that reached `sleep` records the timer and returns. The run's
   status becomes `awaiting_event`, and no instance is reserved for it.
2. The app pauses about a second after its last call, then parks as a
   snapshot after its idle timeout (1 minute on Hobby). Neither state is
   billed.
3. When the timer fires, Gregale wakes the app and calls the workflow handler.
   Steps before the sleep return their recorded results without running, and
   the code after the sleep runs.

The limits are per app. Hobby holds 100 runs that are sleeping or waiting for
an event, beyond the 10 it runs at once; Pro holds 1,000 beyond 50; Scale holds
10,000 beyond 200. A run records at most 1,000 operations. For one delayed call
with no steps around it, a [delayed task](/articles/delayed-tasks-without-redis-scale-to-zero)
is simpler.

## Tested on Gregale, December 6, 2026

A FastAPI workflow ran a charge step, then `await wf.sleep("delivery_delay",
"2m")`. The scheduler's calls to the workflow handler, from
`gregale workflow attempts RUN_ID '$driver'`:

```text
ATTEMPT   STATUS      HTTP    STARTED AT
1         succeeded   200     2026-12-06T13:34:20Z
2         succeeded   200     2026-12-06T13:34:20Z
3         succeeded   200     2026-12-06T13:36:20Z
```

The third call came 2 minutes after the sleep began and moved the run on to
its next step. The charge step's log line appeared once.

What the sleep cost: a Go workflow with four steps and a 90-second sleep,
alone on its app, was billed 0.0010 GB-hours for the whole run. That is about
7 seconds of a 520 MB instance: the time it took to start the run and the
time it took to finish after the sleep.

## What 1,000 sleeping runs cost

None of these engines bills compute while a run sleeps. So we counted the engine's own fee for a run that does 3 short
steps, sleeps 3 days and ends. Prices from each vendor's pages on December 6, 2026:

| Engine               | Billed per run                                     | 1,000 runs a month                      | 10,000 runs a month                       | You also pay for                                         |
| -------------------- | -------------------------------------------------- | --------------------------------------- | ----------------------------------------- | -------------------------------------------------------- |
| Temporal Cloud       | 5 Actions                                          | $0.25                                   | $2.50                                     | Storage, and the workers that run your code              |
| Inngest              | 4 executions                                       | $0 on Free                              | $0 on Free                                | Hosting the app that it calls                            |
| Trigger.dev          | 1 run and about a second of compute                | $0 inside Free's $5                     | $0 inside Free's $5                       | Nothing else                                             |
| Hatchet              | 1 run                                              | $0 on Free                              | $0 on Free                                | Your workers                                             |
| Cloudflare Workflows | 3 steps                                            | $0 on Workers Free                      | $0 on Workers Free                        | Workers Paid at $5, if you need it                       |
| Vercel Workflow      | 14 events                                          | $0 on Hobby                             | $2.80                                     | Pro at $20 for commercial use                            |
| AWS Step Functions   | About 6 state transitions                          | $0.05                                   | $1.40                                     | The Lambda functions behind the steps                    |
| AWS Lambda durable   | 5 operations                                       | $0.04                                   | $0.40                                     | Lambda compute, and stored data                          |
| Upstash Workflow     | 4 steps                                            | $0 on Free                              | $0.40                                     | Hosting the address that it calls                        |
| Gregale              | No fee per run: about 7 seconds of the running app | About 1 GB-RAM-hour, inside Hobby's 200 | About 10 GB-RAM-hours, inside Pro's 1,000 | The plan: Hobby $10, or Pro $30 for 1,000 asleep at once |

The engine's fee is small everywhere. The real bill is what's around it: the server that runs your steps, a plan's
minimum, and how many runs may sleep at once. If you count only the workflow, Gregale costs the most here, because
you pay for the plan. The plan also hosts the app, so compare it with an engine plus a host.

With 1,000 runs a month and a 3-day sleep, about 100 are asleep at any moment, which fits one Hobby app. With 10,000
runs, it's about 1,000.

## Sleeping on other engines

Checked on each vendor's own pages on December 6, 2026:

| Engine               | Billed while sleeping?                              | Longest sleep                               |
| -------------------- | --------------------------------------------------- | ------------------------------------------- |
| Trigger.dev          | No: waits over 5 seconds don't count toward compute | No maximum run duration                     |
| Cloudflare Workflows | No CPU time; the instance's state counts as storage | 365 days                                    |
| Vercel Workflow      | No compute; the sleep is 2 events                   | No limit                                    |
| AWS Lambda durable   | No duration charges until the execution resumes     | An execution can run for up to 1 year       |
| Upstash Workflow     | The sleep is one billed step                        | 7 days on Free, 1 year on pay-as-you-go     |
| Inngest              | Counts toward the run's lifetime                    | 30 days on Free, 90 on Pro, 366 on Business |
| Gregale              | No: the app pauses, then parks                      | 30 days on Hobby, 90 on Pro, 365 on Scale   |

## Sources

[Trigger.dev pricing](https://trigger.dev/pricing),
[Cloudflare Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/)
and [limits](https://developers.cloudflare.com/workflows/reference/limits/),
[Vercel Workflow pricing](https://vercel.com/docs/workflows/pricing),
[AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/) and
[durable functions](https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html),
[Upstash Workflow pricing](https://upstash.com/pricing/workflow),
[Inngest usage limits](https://www.inngest.com/docs/usage-limits/inngest), read
on December 6, 2026. Gregale: [code-first workflows](/docs/code-workflows),
[scale-to-zero](/docs/scale-to-zero) and [plans](/docs/plans).
